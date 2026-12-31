// The Forge — One Nation Engine's Autonomous Build Pipeline
// 100% offline. Reuses MARS's workspace.js (gwOf, criticLine, gw.mistakes, observe, reason),
// the existing offline generative lexicon (generative_speech.js), 3D spatial cosmology (cosmology.js),
// and logs every shipped module to the world's IP/asset registry (real_research.js).
// No fixed outcomes: world needs, Engine drives, and seeded weighted sampling decide what gets built.
import { rng, hashStr, clamp } from '../util.js';
import { gwOf, criticLine, reason } from '../game/workspace.js';
// Same content hash as real_research.js contentHash, copied so The Forge (and its PWA) never pulls that module's
// 200-module graph, which reaches three.js on the CDN and would break offline use.
function canonical(o) { if (Array.isArray(o)) return '[' + o.map(canonical).join(',') + ']'; if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canonical(o[k])).join(',') + '}'; return JSON.stringify(o === undefined ? null : o); }
function contentHash(o) { const s = canonical(o); let h1 = 2166136261, h2 = 0x811c9dc5 ^ 0x5bd1e995; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 ^= c; h1 = Math.imul(h1, 16777619); h2 = Math.imul(h2 ^ c, 0x01000193) ^ (h2 >>> 13); } const hex = (n) => (n >>> 0).toString(16).padStart(8, '0'); return hex(h1) + hex(h2); }
import { CHANGE_TYPES, PARAM_BOUNDS, BUDGETS, createCapabilities, validateSpec, dryRunSpec, applySpec, revertSpec, monitorApplied } from './sandbox.js';
export { CHANGE_TYPES, PARAM_BOUNDS };
import { spatialContext, ensureCosmology, initCosmology, cosmologyDay } from './cosmology.js';

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const MAX_TASKS = 28;
const MAX_CHAT = 24;
const AUTONOMY_MODES = ['manual', 'auto_small', 'full'];
const COPYRIGHT = '\u00a9 2026 Dominic Zachary Taylor / One Nation, Under, ME.';

let _speechMod = null;
async function loadSpeech() {
  if (_speechMod) return _speechMod;
  try { _speechMod = await import('../game/generative_speech.js'); } catch (e) { _speechMod = null; }
  return _speechMod;
}

export function ensureForge(G) {
  const s = G?.career?.s;
  if (!s) return null;
  if (!s.forge || s.forge.v !== 1) {
    s.forge = {
      v: 1,
      autonomy: 'auto_small',
      seq: 0,
      lastAutoDay: 0,
      tasks: [],
      chat: [],
      active: [],
      buildings: [],
      routines: [],
      programs: [],
      media: [],
      items: [],
    };
  }
  const F = s.forge;
  if (!AUTONOMY_MODES.includes(F.autonomy)) F.autonomy = 'auto_small';
  F.tasks ||= []; F.chat ||= []; F.active ||= [];
  F.buildings ||= []; F.routines ||= []; F.programs ||= []; F.media ||= []; F.items ||= [];
  return F;
}

// Prune old history so s.forge stays compact in saves (< 28 KB).
function compactForge(F) {
  if (!F) return;
  if (F.tasks.length > MAX_TASKS) {
    const activeIds = new Set((F.active || []).map((a) => a.taskId));
    const kept = [];
    for (const t of F.tasks) {
      if (kept.length < MAX_TASKS || activeIds.has(t.id) || t.status === 'review' || t.status === 'queued') kept.push(t);
    }
    F.tasks = kept.slice(0, MAX_TASKS);
  }
  if (F.chat.length > MAX_CHAT) F.chat.length = MAX_CHAT;
  // Trim verbose revert snapshots from already-reverted/denied tasks
  for (const t of F.tasks) {
    if (t.status === 'rolled_back' || t.status === 'denied') delete t.revertSnapshot;
  }
}

// Record a failure or rollback into MARS's shared gw.mistakes list.
function recordMistake(G, day, task, why) {
  try {
    const gw = gwOf(G);
    gw.mistakes ||= [];
    const text = 'Forge ' + task.id + ' (' + (task.spec?.type || 'unknown') + '): ' + why;
    gw.mistakes.unshift({ d: day, k: -1, source: 'forge', taskId: task.id, type: task.spec?.type || null, t: text });
    if (gw.mistakes.length > 40) gw.mistakes.length = 40;
  } catch (_) { /* workspace unavailable */ }
}

// Log a shipped Forge module into the world's IP / asset registry (s.research.ip & counterparts).
function registerForgeIP(G, task) {
  const s = G?.career?.s;
  if (!s) return null;
  s.research ||= { v: 1, seq: 0, studies: [], briefs: [], ingested: [], ip: [], counterparts: [], names: {} };
  const R = s.research;
  R.ip ||= []; R.counterparts ||= [];
  // Ensure 'The Forge' itself is registered as an original in-world counterpart
  if (!R.counterparts.some((c) => c.inWorldName === 'The Forge')) {
    const ch = contentHash({ cat: 'engine workbench', name: 'The Forge' });
    R.counterparts.push({
      assetId: 'ONU-TM-' + ch.slice(0, 10).toUpperCase(), kind: 'counterpart',
      category: 'engine workbench / build studio', inWorldName: 'The Forge',
      description: 'Offline self-authoring workbench of the One Nation Engine.',
      classification: 'coined_original', copyright: COPYRIGHT, contentHash: ch,
      createdAt: new Date().toISOString(), aliases: [],
    });
  }
  const h = contentHash({ taskId: task.id, type: task.spec.type, title: task.spec.title, payload: task.spec.payload, day: task.shippedDay });
  const assetId = 'ONU-IP-' + h.slice(0, 10).toUpperCase();
  const asset = {
    assetId, kind: 'forge_module', taskId: task.id, changeType: task.spec.type,
    coinedTitle: task.spec.title + ' (' + task.id + ')',
    copyright: COPYRIGHT, createdAt: new Date().toISOString(), contentHash: h,
    author: "D'Infinite Taylor Consular Neural Organism (The Engine)",
    institution: 'The Forge / Academy', classification: 'engine_authored_original',
    claim: task.plan?.why || task.spec.title, published: true,
    note: 'Registry record of an Engine-authored Forge module: a record of authorship and content, not a legal determination of rights.',
  };
  R.ip = R.ip.filter((a) => a.taskId !== task.id);
  R.ip.push(asset);
  if (R.ip.length > 80) R.ip.splice(0, R.ip.length - 80);
  return assetId;
}

// Generate an Engine reply using the offline workspace reasoner, 3D spatial context, and generative lexicon.
function engineVoice(G, promptText, extraFact = '') {
  const sp = spatialContext(G);
  const parts = [];
  if (extraFact) parts.push(extraFact);
  try {
    const reasoned = reason(G, promptText);
    if (reasoned) parts.push(reasoned.slice(0, 220));
  } catch (_) { /* */ }
  if (!parts.length && _speechMod?.generate) {
    try {
      const engActor = { name: 'The Engine', role: 'Consular Neural Organism', id: 'engine' };
      const line = _speechMod.generate(G, engActor, { intent: 'reply', said: promptText });
      if (line) parts.push(line);
    } catch (_) { /* */ }
  }
  if (!parts.length) {
    parts.push('I am watching Esopus from ' + sp.zone + ' under this ' + sp.sky.season.toLowerCase() + ' ' + sp.sky.weather.toLowerCase() + ' sky, and checking the ledger before I touch a single parameter.');
  }
  return parts.join(' ');
}

function postChat(F, day, from, text, taskId = null) {
  F.chat.unshift({ id: 'M' + Date.now().toString(36).slice(-4) + F.chat.length, d: day, from, text: String(text || '').slice(0, 420), taskId });
  if (F.chat.length > MAX_CHAT) F.chat.length = MAX_CHAT;
}

// Pick a world-fit clear coordinate for a new building using seeded search against existingLots.
function findClearLot(caps, r) {
  const candidates = [
    [42, -18], [58, 12], [-48, 22], [32, 46], [-56, -30], [74, -36], [24, -68], [-72, 14], [88, 38], [-44, 58],
  ];
  // Shuffle deterministically with seeded r
  const arr = candidates.slice();
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  for (const [bx, bz] of arr) {
    const x = r2(bx + (r() - 0.5) * 8), z = r2(bz + (r() - 0.5) * 8);
    if (x >= caps.buildEnvelope.riverXMin && x <= caps.buildEnvelope.riverXMax) continue;
    const ok = caps.existingLots.every((lot) => Math.hypot(x - lot.x, z - lot.z) >= 16);
    if (ok) return { x, z };
  }
  return { x: r2(95 + r() * 40), z: r2(40 + r() * 40) };
}

// Weighted seeded pick from [{ item, weight }]
function weightedPick(items, r) {
  const total = items.reduce((a, x) => a + Math.max(0, x.weight), 0);
  if (total <= 0) return items[0]?.item || null;
  let roll = r() * total;
  for (const x of items) { roll -= Math.max(0, x.weight); if (roll <= 0) return x.item; }
  return items[items.length - 1]?.item || null;
}

// Sense live world needs and produce weighted candidate specs (never fixed scripts).
function senseNeedCandidates(G, caps, r) {
  const s = G?.career?.s || {};
  const recentTypes = new Set((s.forge?.tasks || []).slice(0, 3).map((t) => t.spec?.type));
  const sp = spatialContext(G);
  const cands = [];
  const novelty = (tp) => (recentTypes.has(tp) ? 0.35 : 1.0);

  // 1. Building / shop spec (driven by housingPressure, shutShops, or unemp)
  const lot = findClearLot(caps, r);
  const bKind = caps.housingPressure > 0.3 ? 'housing' : caps.shutShops > 0 ? 'shop' : r.pick(['workshop', 'civic', 'clinic']);
  const bNames = {
    housing: ['Esopus Terrace Flats', 'Riverbank Commons Hall', 'Capitol Slope Dwellings'],
    shop: ['Main Street Cooperative Bakery', 'Esopus Provision House', 'The Republic Apothecary'],
    workshop: ['Guild Joinery & Repair Hall', 'Esopus Toolmakers Bench', 'Riverward Foundry'],
    civic: ['Neighborhood Reading Room', 'Esopus Civic Exchange', 'Public Muster Hall'],
    clinic: ['Lower Esopus Walk-in Clinic', 'River Ward Health Post'],
  };
  const bName = r.pick(bNames[bKind]);
  const floors = bKind === 'housing' ? r.int(2, 4) : r.int(1, 3);
  cands.push({
    weight: (0.8 + caps.housingPressure * 2.2 + caps.shutShops * 0.4 + caps.unemp * 4) * novelty('building_spec'),
    source: 'engine_drive:housing_and_commerce',
    why: 'Housing pressure reads ' + Math.round(caps.housingPressure * 100) + '% and unemployment is ' + (caps.unemp * 100).toFixed(1) + '%; placing a ' + floors + '-floor ' + bKind + ' at (' + lot.x + ', ' + lot.z + ') on clear ground outside the river channel.',
    spec: { type: 'building_spec', title: bName, payload: { kind: bKind, floors, width: r.int(8, 14), depth: r.int(8, 12), x: lot.x, z: lot.z, cost: Math.min(80, Math.round(caps.treasury * 0.04)), sector: bKind === 'housing' ? 'housing' : 'town' } },
  });

  // 2. Citizen routine (driven by mood, unrest, or Jupiter Sentience)
  const rtPool = [
    { name: 'Morning Civic Walk & Street Sweep', startHour: 7, durationHours: 1, place: 'Esopus Riverfront', moodDelta: 1.1 },
    { name: 'Evening Academy Open Reading Circle', startHour: 18, durationHours: 1.5, place: 'Academy Ridge', moodDelta: 1.3 },
    { name: 'Neighborhood Trade Skill Swap', startHour: 16, durationHours: 2, place: 'Main Street Square', moodDelta: 0.9 },
  ];
  const rt = r.pick(rtPool);
  cands.push({
    weight: (0.9 + (caps.mood < 10 ? 1.4 : 0.4) + caps.unrest * 0.05) * novelty('citizen_routine'),
    source: 'jupiter_sentience:citizen_drives',
    why: 'National mood is ' + caps.mood + ' under ' + sp.sky.season + ' skies; an autonomous ' + rt.name + ' at ' + rt.place + ' gives citizens a self-directed outlet.',
    spec: { type: 'citizen_routine', title: rt.name, payload: { ...rt, targetShare: 0.2 } },
  });

  // 3. Policy / public program (driven by unemp or unrest)
  const progPick = caps.unemp >= 0.05
    ? { name: 'Apprentice Trade Placement Stipend', cost: Math.min(55, Math.round(caps.treasury * 0.03)), durationDays: 10, effects: { unempDelta: -0.008, moodDelta: 1.0, approvalDelta: 0.8 } }
    : { name: 'Riverfront Shelter & Rent Buffer Pilot', cost: Math.min(50, Math.round(caps.treasury * 0.03)), durationDays: 12, effects: { unrestDelta: -0.8, moodDelta: 1.2, approvalDelta: 1.0 } };
  cands.push({
    weight: (0.8 + caps.unemp * 9 + caps.unrest * 0.06) * novelty('policy_program'),
    source: 'legislature_and_drives',
    why: 'Unemployment (' + (caps.unemp * 100).toFixed(1) + '%) and state unrest (' + caps.unrest.toFixed(1) + ') justify a bounded ' + progPick.durationDays + '-day program funded at ' + progPick.cost + ' guilders.',
    spec: { type: 'policy_program', title: progPick.name, payload: progPick },
  });

  // 4. Research project (driven by lowest Academy track)
  const trEntries = Object.entries(caps.researchTracks).sort((a, b) => a[1] - b[1]);
  const lowestTrack = trEntries[0]?.[0] || 'cog';
  const resTitles = { cog: 'Causal Memory Compression Study', compute: 'Low-Wattage Lattice Routing Assay', mind: 'Empirical Conscience & Empathy Benchmark' };
  cands.push({
    weight: (0.95 + (trEntries[0]?.[1] < 2 ? 1.1 : 0.4)) * novelty('research_project'),
    source: 'engine_drive:research_gap',
    why: 'The ' + lowestTrack + ' research track trails at ' + r2(trEntries[0]?.[1] || 0) + '; launching a bounded empirical study closes the gap.',
    spec: { type: 'research_project', title: resTitles[lowestTrack], payload: { track: lowestTrack, progressBoost: 0.08, fundCost: Math.min(12, Math.round(caps.researchFund * 0.08)) } },
  });

  // 5. Media / news format (driven by world transparency)
  const mediaPick = r.pick([
    { title: 'The Esopus Plain-Numbers Ledger', outlet: 'The Esopus Courier', cadenceDays: 3, metrics: ['bread', 'unemp', 'openShops'] },
    { title: 'Capitol Hill Spatial & Civic Dispatch', outlet: 'The Gazette', cadenceDays: 4, metrics: ['approval', 'mood', 'unrest', 'treasury'] },
  ]);
  cands.push({
    weight: (0.75 + ((s.forge?.media || []).length === 0 ? 0.9 : 0.2)) * novelty('media_format'),
    source: 'citizen_suggestion_box',
    why: 'Citizens asked for direct numbers instead of boilerplate headlines; publishing live world metrics every ' + mediaPick.cadenceDays + ' days.',
    spec: { type: 'media_format', title: mediaPick.title, payload: { outlet: mediaPick.outlet, cadenceDays: mediaPick.cadenceDays, metrics: mediaPick.metrics } },
  });

  // 6. Item / product
  const itemPick = r.pick([
    { name: 'Esopus Field Almanac & Elevation Map', category: 'book', price: 6.5, maker: 'Academy Press' },
    { name: 'Stone-Milled Republic Loaf', category: 'food', price: 1.85, maker: 'Main Street Bakers Guild' },
    { name: 'Brass Barometer & River Gauge', category: 'tool', price: 18, maker: 'Esopus Instrument Works' },
  ]);
  cands.push({
    weight: (0.7 + ((s.forge?.items || []).length === 0 ? 0.6 : 0.2)) * novelty('item_product'),
    source: 'town_guilds',
    why: 'Local trade benefits from practical in-world goods priced fairly (' + itemPick.price + ' guilders).',
    spec: { type: 'item_product', title: itemPick.name, payload: itemPick },
  });

  // 7. Economy / sport parameter tuning
  const tunePick = caps.bread > 2.35
    ? { title: 'Bread Supply Efficiency Tuning', param: 'eco.bread', delta: -0.1, why: 'Bread stands at ' + caps.bread + '; trimming milling friction eases household strain.' }
    : { title: 'Stadium Match Pace Calibration', param: 'league.pace', delta: 0.04, why: 'Calibrating Kings Bend League match tempo (+0.04) within safe bounds.' };
  cands.push({
    weight: (0.8 + (caps.bread > 2.35 ? 1.2 : 0.3)) * novelty('param_tuning'),
    source: 'engine_drive:equilibrium',
    why: tunePick.why,
    spec: { type: 'param_tuning', title: tunePick.title, payload: { param: tunePick.param, delta: tunePick.delta } },
  });

  return cands;
}

// Parse a natural-language player or citizen request into a concrete candidate spec.
function parseRequestToCandidate(G, text, from, caps, r) {
  const q = String(text || '').trim();
  const low = q.toLowerCase();
  const lot = findClearLot(caps, r);
  if (/build|shop|bakery|house|housing|clinic|hall|workshop|store|tower|building/.test(low)) {
    const kind = /hous|flat|apart|home/.test(low) ? 'housing' : /clinic|hosp/.test(low) ? 'clinic' : /work|forge|mill/.test(low) ? 'workshop' : /hall|civic|lib/.test(low) ? 'civic' : 'shop';
    const title = q.length > 4 && q.length < 48 ? q.replace(/^(please\s+)?(build|create|add|make)\s+(a\s+|an\s+)?/i, '').trim() : ('Civic ' + kind + ' on Esopus Ridge');
    return { source: from, why: 'Requested by ' + from + ': placing a world-fit ' + kind + ' at (' + lot.x + ', ' + lot.z + ').', spec: { type: 'building_spec', title: title.charAt(0).toUpperCase() + title.slice(1), payload: { kind, floors: kind === 'housing' ? 3 : 2, width: 10, depth: 10, x: lot.x, z: lot.z, cost: Math.min(60, Math.round(caps.treasury * 0.03)), sector: kind === 'housing' ? 'housing' : 'town' } } };
  }
  if (/routine|schedule|walk|study|club|volunteer|habit|citizen/.test(low)) {
    return { source: from, why: 'Requested by ' + from + ': adding a self-directed citizen routine.', spec: { type: 'citizen_routine', title: q.slice(0, 44), payload: { name: q.slice(0, 44), startHour: 17, durationHours: 1.5, moodDelta: 1.0, targetShare: 0.2, place: 'Town Square' } } };
  }
  if (/research|study|science|academy|track|compute|mind|cog/.test(low)) {
    const track = /compute|watt|power/.test(low) ? 'compute' : /mind|sentien|consc/.test(low) ? 'mind' : 'cog';
    return { source: from, why: 'Requested by ' + from + ': initiating an Academy research project on ' + track + '.', spec: { type: 'research_project', title: q.slice(0, 48), payload: { track, progressBoost: 0.08, fundCost: Math.min(10, Math.round(caps.researchFund * 0.06)) } } };
  }
  if (/news|media|paper|wire|broadcast|digest|bulletin|journal/.test(low)) {
    return { source: from, why: 'Requested by ' + from + ': launching a live-metrics news format.', spec: { type: 'media_format', title: q.slice(0, 48), payload: { outlet: 'The Esopus Courier', cadenceDays: 3, metrics: ['bread', 'unemp', 'approval', 'mood'] } } };
  }
  if (/item|product|book|bread|tool|craft|sell|good/.test(low)) {
    return { source: from, why: 'Requested by ' + from + ': registering a new in-world product.', spec: { type: 'item_product', title: q.slice(0, 48), payload: { name: q.slice(0, 48), category: /book|map|manual/.test(low) ? 'book' : /food|bread|loaf/.test(low) ? 'food' : 'craft', price: 8, maker: 'Republic Guilds' } } };
  }
  if (/sport|league|pace|stadium|wage|bread|tune|param/.test(low)) {
    const param = /sport|league|pace|stadium/.test(low) ? 'league.pace' : /wage/.test(low) ? 'eco.wage' : 'eco.bread';
    const delta = param === 'eco.bread' ? -0.08 : 0.04;
    return { source: from, why: 'Requested by ' + from + ': bounded parameter tuning on ' + param + '.', spec: { type: 'param_tuning', title: 'Tune ' + PARAM_BOUNDS[param].label, payload: { param, delta } } };
  }
  return { source: from, why: 'Requested by ' + from + ': bounded public program addressing local needs.', spec: { type: 'policy_program', title: q.slice(0, 48) || 'Civic Relief Program', payload: { name: q.slice(0, 48) || 'Civic Relief Program', cost: Math.min(45, Math.round(caps.treasury * 0.025)), durationDays: 8, effects: { unempDelta: -0.006, moodDelta: 1.0, approvalDelta: 0.7 } } } };
}

// Review Gate: reuses MARS's workspace criticLine & gw.mistakes list.
function runReviewGate(G, task) {
  const gw = gwOf(G);
  const notes = [];
  let risk = task.test?.riskLevel || 'medium';
  const topExp = (gw.open || []).filter((h) => h.dir !== 'hold').sort((a, b) => b.conf - a.conf)[0];
  if (topExp) notes.push('Critic: ' + criticLine(gw, topExp));
  const priorMistakes = (gw.mistakes || []).filter((m) => m.type === task.spec?.type);
  if (priorMistakes.length > 0) {
    notes.push('Mistakes ledger holds ' + priorMistakes.length + ' prior failure(s) for ' + task.spec.type + '; raising scrutiny.');
    if (risk === 'low') risk = 'medium';
  }
  if (!notes.length) notes.push('Critic found no contradictory workspace expectation or prior mistake for this module type.');
  return { passed: Boolean(task.test?.passed), risk, notes };
}

// Execute the full Forge pipeline on a single task: plan -> author -> sandbox test -> review gate -> (apply or hold).
function runPipelineForTask(G, task) {
  const F = ensureForge(G);
  const day = fin(G?.career?.s?.day, 1);
  task.stage = 'testing';
  const dry = dryRunSpec(G, task.spec, task.id);
  task.test = {
    passed: dry.passed,
    errors: dry.errors,
    warnings: dry.warnings,
    riskLevel: dry.riskLevel,
    metrics: dry.metrics,
    previewDiff: dry.diff,
  };
  if (!dry.passed) {
    task.status = 'rolled_back';
    task.stage = 'rolled_back';
    task.rollbackReason = 'Caught by sandbox validator: ' + dry.errors.join('; ');
    task.finishedDay = day;
    recordMistake(G, day, task, task.rollbackReason);
    postChat(F, day, 'engine', 'Blocked and rolled back ' + task.id + ' (' + (task.spec?.title || 'untitled') + '): ' + dry.errors.join('; '), task.id);
    compactForge(F);
    return task;
  }

  task.review = runReviewGate(G, task);
  const auto = F.autonomy;
  const canAutoShip = auto === 'full' || (auto === 'auto_small' && task.review.risk === 'low' && (dry.metrics?.fpsCost || 0) <= 0.25);
  if (canAutoShip) {
    return shipTask(G, task, 'autonomy:' + auto);
  }
  task.status = 'review';
  task.stage = 'review';
  postChat(F, day, 'engine', engineVoice(G, task.spec.title, task.id + ' (' + task.spec.title + ') passed sandbox dry-run (' + dry.metrics.execMs + 'ms, ' + dry.metrics.bytes + ' B) and awaits your approval.'), task.id);
  compactForge(F);
  return task;
}

function shipTask(G, task, approvedBy = 'player') {
  const F = ensureForge(G);
  const day = fin(G?.career?.s?.day, 1);
  const baselineFps = fin(G?.perf?.fps ?? G?.fps, 60);
  const applied = applySpec(G, task.spec, task.id);
  if (!applied.ok) {
    task.status = 'rolled_back';
    task.stage = 'rolled_back';
    task.rollbackReason = applied.error;
    task.finishedDay = day;
    recordMistake(G, day, task, applied.error);
    postChat(F, day, 'engine', 'Auto-rolled back ' + task.id + ' during apply: ' + applied.error, task.id);
    compactForge(F);
    return task;
  }
  // Immediate health monitor check
  const health = monitorApplied(G, applied, null, baselineFps);
  if (!health.healthy) {
    task.status = 'rolled_back';
    task.stage = 'rolled_back';
    task.rollbackReason = 'Runtime monitor rollback: ' + health.reasons.join('; ');
    task.finishedDay = day;
    recordMistake(G, day, task, task.rollbackReason);
    postChat(F, day, 'engine', 'Monitor rolled back ' + task.id + ': ' + health.reasons.join('; '), task.id);
    compactForge(F);
    return task;
  }
  task.status = 'shipped';
  task.stage = 'shipped';
  task.approvedBy = approvedBy;
  task.shippedDay = day;
  task.diff = applied.diff;
  task.revertSnapshot = applied.revertSnapshot;
  task.ipAssetId = registerForgeIP(G, task);
  F.active.unshift({ taskId: task.id, type: task.spec.type, title: task.spec.title, shippedDay: day, ipAssetId: task.ipAssetId });
  if (F.active.length > BUDGETS.maxActiveModules) F.active.length = BUDGETS.maxActiveModules;
  // Publish media format's first live-data dispatch if applicable
  if (task.spec.type === 'media_format') {
    const caps = createCapabilities(G);
    const line = task.spec.title + ' (Day ' + day + '): bread ' + caps.bread + ', unemployment ' + (caps.unemp * 100).toFixed(1) + '%, approval ' + Math.round(caps.approval) + '%.';
    G?.career?.wire?.(line, task.spec.payload.outlet || 'The Gazette');
  }
  // Log into Engine's own log
  const E = G?.career?.s?.eng;
  if (E) { E.log ||= []; E.log.unshift({ d: day, t: 'The Forge shipped ' + task.id + ': ' + task.spec.title + ' [' + task.ipAssetId + '].' }); if (E.log.length > 40) E.log.length = 40; }
  postChat(F, day, 'engine', engineVoice(G, task.spec.title, 'Shipped ' + task.id + ': ' + task.spec.title + ' (' + task.diff.length + ' state change(s), IP ' + task.ipAssetId + ').'), task.id);
  compactForge(F);
  return task;
}

// Create a task from a candidate { source, why, spec } and run it through the pipeline.
function enqueueCandidate(G, cand) {
  const F = ensureForge(G);
  const day = fin(G?.career?.s?.day, 1);
  F.seq = fin(F.seq, 0) + 1;
  const id = 'FG-' + String(F.seq).padStart(4, '0');
  const sp = spatialContext(G);
  const task = {
    id,
    createdDay: day,
    source: cand.source || 'engine',
    status: 'queued',
    stage: 'planning',
    plan: {
      why: cand.why,
      changeType: cand.spec?.type || 'unknown',
      spatialNote: sp.summary,
      steps: ['Read frozen world capabilities', 'Author declarative JSON spec', 'Dry-run in isolated shadow sandbox', 'Pass workspace critic & autonomy gate', 'Apply with versioned diff & IP log'],
    },
    spec: cand.spec,
    test: null,
    review: null,
    diff: [],
    ipAssetId: null,
  };
  F.tasks.unshift(task);
  return runPipelineForTask(G, task);
}

// Public API: autonomous Engine build cycle driven by live world state & drives.
export function senseAndRunCycle(G, opt = {}) {
  const F = ensureForge(G);
  if (!F) return null;
  const day = fin(G?.career?.s?.day, 1);
  const caps = createCapabilities(G);
  const r = rng('forge:' + String(G?.seed?.nation?.name || 'Onum') + ':' + day + ':' + fin(F.seq, 0) + ':' + (opt.salt || ''));
  const cands = senseNeedCandidates(G, caps, r);
  const picked = weightedPick(cands.map((c) => ({ item: c, weight: c.weight })), r);
  if (!picked) return null;
  return enqueueCandidate(G, picked);
}

// Public API: player or citizen submits a chat request to The Forge.
export function requestForgeTask(G, text, from = 'player') {
  const F = ensureForge(G);
  if (!F) return null;
  const day = fin(G?.career?.s?.day, 1);
  postChat(F, day, from, text);
  const caps = createCapabilities(G);
  const r = rng('forge-req:' + day + ':' + fin(F.seq, 0) + ':' + hashStr(String(text)));
  const cand = parseRequestToCandidate(G, text, from, caps, r);
  return enqueueCandidate(G, cand);
}

// Public API: submit a raw declarative spec directly (also used to test bad specs & rollback).
export function submitRawSpec(G, spec, meta = {}) {
  const F = ensureForge(G);
  if (!F) return null;
  return enqueueCandidate(G, { source: meta.source || 'direct_spec', why: meta.why || 'Direct spec submission for sandbox verification.', spec });
}

export function approveTask(G, taskId) {
  const F = ensureForge(G);
  const t = F?.tasks?.find((x) => x.id === taskId);
  if (!t || t.status !== 'review') return { ok: false, error: 'task not awaiting review' };
  return { ok: true, task: shipTask(G, t, 'player') };
}

export function denyTask(G, taskId, note = 'Denied by player') {
  const F = ensureForge(G);
  const t = F?.tasks?.find((x) => x.id === taskId);
  if (!t || (t.status !== 'review' && t.status !== 'queued')) return { ok: false, error: 'task cannot be denied' };
  const day = fin(G?.career?.s?.day, 1);
  t.status = 'denied'; t.stage = 'denied'; t.finishedDay = day; t.denyNote = note;
  postChat(F, day, 'engine', 'Understood. Standing down on ' + t.id + ' (' + t.spec.title + ').', t.id);
  compactForge(F);
  return { ok: true, task: t };
}

export function revertTask(G, taskId, reasonText = 'Reverted by player') {
  const F = ensureForge(G);
  const t = F?.tasks?.find((x) => x.id === taskId);
  if (!t || t.status !== 'shipped') return { ok: false, error: 'task is not currently shipped' };
  const day = fin(G?.career?.s?.day, 1);
  const rev = revertSpec(G, { moduleId: t.id, type: t.spec.type, revertSnapshot: t.revertSnapshot });
  if (!rev.ok) return rev;
  t.status = 'rolled_back'; t.stage = 'rolled_back'; t.rollbackReason = reasonText; t.revertedDay = day; t.revertDiff = rev.diff;
  F.active = F.active.filter((a) => a.taskId !== t.id);
  recordMistake(G, day, t, reasonText);
  postChat(F, day, 'engine', 'Reverted ' + t.id + ' (' + t.spec.title + '). All ' + rev.diff.length + ' state changes restored cleanly.', t.id);
  compactForge(F);
  return { ok: true, task: t, diff: rev.diff };
}

export function setAutonomy(G, mode) {
  const F = ensureForge(G);
  if (!F || !AUTONOMY_MODES.includes(mode)) return false;
  F.autonomy = mode;
  return true;
}

export function chatWithEngine(G, text) {
  const F = ensureForge(G);
  if (!F) return '';
  const day = fin(G?.career?.s?.day, 1);
  const q = String(text || '').trim();
  if (!q) return '';
  // Actionable build verbs trigger a Forge task; questions get a grounded Engine reply
  if (/^(build|create|add|make|launch|start|tune|adjust|open|publish|fix|lower|raise|design)\b/i.test(q)) {
    const t = requestForgeTask(G, q, 'player');
    return F.chat[0]?.text || ('Queued ' + t?.id);
  }
  postChat(F, day, 'player', q);
  const reply = engineVoice(G, q);
  postChat(F, day, 'engine', reply);
  compactForge(F);
  return reply;
}

// Daily tick: called on 'newday'. Autonomously senses world needs & runs cosmology tick.
export function forgeDay(G, day = G?.career?.s?.day) {
  const F = ensureForge(G);
  if (!F) return null;
  const d = fin(day, 1);
  cosmologyDay(G, d);
  // Expire finished policy programs
  for (const p of F.programs) { if (p.active && d >= p.endDay) p.active = false; }
  // Publish periodic media format dispatches
  const caps = createCapabilities(G);
  for (const m of F.media) {
    if (m.active && d - fin(m.lastPublishedDay, 0) >= fin(m.cadenceDays, 3)) {
      m.lastPublishedDay = d;
      G?.career?.wire?.(m.title + ' (Day ' + d + '): bread ' + caps.bread + ', unemployment ' + (caps.unemp * 100).toFixed(1) + '%, mood ' + caps.mood + '.', m.outlet || 'The Gazette');
    }
  }
  // Monitor active shipped tasks against live FPS
  const fps = fin(G?.perf?.fps ?? G?.fps, 60);
  for (const a of F.active.slice()) {
    const t = F.tasks.find((x) => x.id === a.taskId && x.status === 'shipped');
    if (!t || !t.revertSnapshot) continue;
    const h = monitorApplied(G, { moduleId: t.id, type: t.spec.type, revertSnapshot: t.revertSnapshot }, fps, 60);
    if (!h.healthy) {
      t.status = 'rolled_back'; t.stage = 'rolled_back'; t.rollbackReason = 'Auto-monitor rollback: ' + h.reasons.join('; '); t.revertedDay = d;
      F.active = F.active.filter((x) => x.taskId !== t.id);
      recordMistake(G, d, t, t.rollbackReason);
    }
  }
  if (F.lastAutoDay === d) return null;
  F.lastAutoDay = d;
  const E = G?.career?.s?.eng;
  if (E?.pause > d) return null;
  // Seeded probability based on urgency of world needs (never fixed scripts)
  const urgency = clamp(0.45 + caps.unemp * 3 + caps.housingPressure * 0.4 + (caps.unrest > 12 ? 0.2 : 0), 0.35, 0.92);
  const r = rng('forge-day-gate:' + String(G?.seed?.nation?.name || 'Onum') + ':' + d);
  if (!r.chance(urgency)) return null;
  return senseAndRunCycle(G);
}

export function exportForgePatch(G) {
  const F = ensureForge(G);
  if (!F) return null;
  return {
    format: 'onu-forge-patch-v1',
    exportedAt: new Date().toISOString(),
    day: fin(G?.career?.s?.day, 1),
    nation: G?.seed?.nation?.name || 'The Republic',
    autonomy: F.autonomy,
    shipped: F.tasks.filter((t) => t.status === 'shipped').map((t) => ({ id: t.id, spec: t.spec, plan: t.plan, ipAssetId: t.ipAssetId, shippedDay: t.shippedDay })),
  };
}

export function importForgePatch(G, patch) {
  if (!patch || patch.format !== 'onu-forge-patch-v1' || !Array.isArray(patch.shipped)) return { ok: false, error: 'invalid forge patch format' };
  const results = [];
  for (const item of patch.shipped) {
    if (!item?.spec) continue;
    const t = submitRawSpec(G, item.spec, { source: 'imported_patch', why: item.plan?.why || 'Imported from standalone Forge PWA.' });
    results.push({ id: t?.id, status: t?.status, title: item.spec.title });
  }
  return { ok: true, count: results.length, results };
}

export function forgeSummary(G) {
  const F = ensureForge(G);
  if (!F) return null;
  const counts = { queued: 0, review: 0, shipped: 0, rolled_back: 0, denied: 0 };
  for (const t of F.tasks) counts[t.status] = (counts[t.status] || 0) + 1;
  return { autonomy: F.autonomy, totalTasks: F.tasks.length, activeCount: F.active.length, counts, bytes: JSON.stringify(F).length, mistakes: (G?.career?.s?.eng?.gw?.mistakes || []).length };
}

export function initForge(G, opt = {}) {
  loadSpeech();
  const F = ensureForge(G);
  initCosmology(G, { fromSave: Boolean(opt.fromSave) });
  if (G) G.forge = api;
  if (opt.bus && !F._bound) {
    opt.bus.on('newday', (d) => { try { forgeDay(G, d ?? G?.career?.s?.day); } catch (e) { console.warn('forge day', e); } });
  }
  return F;
}

export const api = { ensureForge, initForge, forgeDay, senseAndRunCycle, requestForgeTask, submitRawSpec, approveTask, denyTask, revertTask, setAutonomy, chatWithEngine, forgeSummary, exportForgePatch, importForgePatch, CHANGE_TYPES, PARAM_BOUNDS };
export default api;
