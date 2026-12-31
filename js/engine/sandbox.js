// The Forge — Capability-Limited Sandbox Runtime & Validator
// 100% offline. Zero eval / zero Function() on arbitrary strings.
// Every Engine-authored change is a declarative JSON spec validated against frozen capabilities,
// dry-run on an isolated shadow slice, checked against cost/FPS/byte budgets, applied with a
// full revert snapshot, and monitored for runtime health with automatic rollback.

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const r3 = (v) => Math.round(v * 1000) / 1000;

export const BUDGETS = Object.freeze({
  maxSpecBytes: 4096,
  maxExecMs: 25,
  maxFpsCostMs: 1.5,
  minSafeFps: 28,
  maxFpsDrop: 12,
  maxActiveModules: 16,
  maxForgeSaveBytes: 32768,
});

export const CHANGE_TYPES = Object.freeze({
  building_spec: Object.freeze({ id: 'building_spec', label: 'Building / Shop Spec', fpsCost: 0.45, baseRisk: 'medium', description: 'Places a new shop, housing hall, or civic building via world-fit clearance rules.' }),
  citizen_routine: Object.freeze({ id: 'citizen_routine', label: 'Citizen Routine / Behavior Rule', fpsCost: 0.18, baseRisk: 'low', description: 'Adds an autonomous daily routine or civic behavior rule for eligible citizens.' }),
  policy_program: Object.freeze({ id: 'policy_program', label: 'Policy / Public Program', fpsCost: 0.08, baseRisk: 'medium', description: 'Institutes a bounded public program (housing, retraining, transit, clinic) funded from treasury.' }),
  research_project: Object.freeze({ id: 'research_project', label: 'Research Project', fpsCost: 0.1, baseRisk: 'low', description: 'Launches an empirical Academy / Engine research study on cog, compute, or mind tracks.' }),
  media_format: Object.freeze({ id: 'media_format', label: 'Media / News Format', fpsCost: 0.05, baseRisk: 'low', description: 'Creates a world-data-driven dispatch or broadcast format published on The Wire.' }),
  item_product: Object.freeze({ id: 'item_product', label: 'Item / Product', fpsCost: 0.06, baseRisk: 'low', description: 'Registers a new craft good, civic manual, or local product in the Republic catalog.' }),
  param_tuning: Object.freeze({ id: 'param_tuning', label: 'Economy / Sport Parameter Patch', fpsCost: 0.04, baseRisk: 'medium', description: 'Adjusts an economy or sport simulation parameter within strict hard-clamped bounds.' }),
});

export const PARAM_BOUNDS = Object.freeze({
  'eco.wage': Object.freeze({ min: 0.65, max: 1.75, maxDelta: 0.08, label: 'Going wage index' }),
  'eco.bread': Object.freeze({ min: 1.1, max: 5.5, maxDelta: 0.25, label: 'Price of bread' }),
  'eco.unemp': Object.freeze({ min: 0.015, max: 0.28, maxDelta: 0.02, label: 'Unemployment rate' }),
  'eco.sec.town.cap': Object.freeze({ min: 0.5, max: 2.0, maxDelta: 0.12, label: 'Town sector capacity' }),
  'eco.sec.food.cap': Object.freeze({ min: 0.5, max: 2.0, maxDelta: 0.12, label: 'Food sector capacity' }),
  'eco.sec.housing.cap': Object.freeze({ min: 0.5, max: 2.0, maxDelta: 0.12, label: 'Housing sector capacity' }),
  'eco.sec.ind.cap': Object.freeze({ min: 0.5, max: 2.0, maxDelta: 0.12, label: 'Industry sector capacity' }),
  'league.pace': Object.freeze({ min: 0.75, max: 1.35, maxDelta: 0.1, label: 'League match pace' }),
  'league.attendanceBoost': Object.freeze({ min: 0.8, max: 1.4, maxDelta: 0.1, label: 'Stadium attendance factor' }),
  's.mood': Object.freeze({ min: -50, max: 80, maxDelta: 4, label: 'National mood adjustment' }),
});

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf']);
const INJECTION_RE = /(?:\beval\s*\(|\bFunction\s*\(|<\s*script\b|javascript:|\bfetch\s*\(|XMLHttpRequest|\bdocument\s*\.|\bwindow\s*\.|\blocalStorage\b|\bindexedDB\b|\bimport\s*\()/i;

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  Object.freeze(obj);
  for (const k of Object.keys(obj)) deepFreeze(obj[k]);
  return obj;
}

function scanSecurity(val, path = 'spec', errors = [], depth = 0) {
  if (depth > 8) { errors.push(path + ': nesting exceeds maximum depth (8)'); return errors; }
  if (val === null || val === undefined) return errors;
  const t = typeof val;
  if (t === 'function' || t === 'symbol' || t === 'bigint') { errors.push(path + ': disallowed type ' + t); return errors; }
  if (t === 'number') { if (!Number.isFinite(val)) errors.push(path + ': non-finite number'); return errors; }
  if (t === 'string') {
    if (val.length > 600) errors.push(path + ': string exceeds 600 chars');
    if (INJECTION_RE.test(val)) errors.push(path + ': disallowed executable or DOM/network token');
    return errors;
  }
  if (Array.isArray(val)) {
    if (val.length > 40) errors.push(path + ': array exceeds 40 items');
    for (let i = 0; i < val.length; i++) scanSecurity(val[i], path + '[' + i + ']', errors, depth + 1);
    return errors;
  }
  if (t === 'object') {
    const keys = Object.keys(val);
    if (keys.length > 32) errors.push(path + ': object exceeds 32 keys');
    for (const k of keys) {
      if (FORBIDDEN_KEYS.has(k)) { errors.push(path + ': forbidden key ' + k); continue; }
      scanSecurity(val[k], path + '.' + k, errors, depth + 1);
    }
  }
  return errors;
}

export function createCapabilities(G) {
  const s = G?.career?.s || {};
  const eco = s.eco || {};
  const town = s.town || {};
  const firms = Object.values(town.firms || {});
  const openShops = firms.filter((f) => f && f.open).length;
  const shutShops = firms.filter((f) => f && !f.open).length;
  const states = G?.seed?.states || [];
  const unrest = states.length ? states.reduce((a, st) => a + fin(st.unrest, 0), 0) / states.length : 0;
  const agi = s.agi || {};
  const tracks = {
    cog: agi.tracks?.cog ? fin(agi.tracks.cog.i) + Math.min(1, fin(agi.tracks.cog.p)) : 0,
    compute: agi.tracks?.compute ? fin(agi.tracks.compute.i) + Math.min(1, fin(agi.tracks.compute.p)) : 0,
    mind: agi.tracks?.mind ? fin(agi.tracks.mind.i) + Math.min(1, fin(agi.tracks.mind.p)) : 0,
  };
  const existingLots = [];
  for (const p of (G?.B?.places?.shops || [])) {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) existingLots.push({ id: p.key || p.name || 'lot', x: r3(p.x), z: r3(p.z), r: fin(p.r, 8), open: true });
  }
  for (const b of (s.forge?.buildings || [])) {
    if (b && Number.isFinite(b.x) && Number.isFinite(b.z)) existingLots.push({ id: b.id, x: r3(b.x), z: r3(b.z), r: fin(b.footprint, 8), open: true });
  }
  return deepFreeze({
    day: fin(s.day, 1),
    bread: r3(fin(eco.bread ?? s.bread, 2)),
    wage: r3(fin(eco.wage, 1)),
    unemp: r3(fin(eco.unemp, 0.06)),
    approval: r3(fin(s.approval, 50)),
    mood: r3(fin(s.mood, 0)),
    treasury: r3(fin(s.money?.treasury, 1000)),
    unrest: r3(unrest),
    openShops,
    shutShops,
    vacantLots: shutShops,
    housingPressure: r3(clamp(fin(eco.unemp, 0.06) * 2.5 + (fin(eco.bread ?? s.bread, 2) - 2) * 0.25 + (shutShops > 2 ? 0.2 : 0), 0, 1)),
    researchFund: r3(fin(agi.fund, 100)),
    researchMw: r3(fin(agi.mw, 1)),
    researchTracks: tracks,
    leagueTeams: (s.league?.teams || []).length,
    leaguePace: r3(fin(s.league?.pace, 1)),
    leagueAttendanceBoost: r3(fin(s.league?.attendanceBoost, 1)),
    citizenCount: (G?.cast?.list || G?.seed?.npcs || []).length,
    activeForgeModules: (s.forge?.active || []).length,
    mistakesCount: (s.eng?.gw?.mistakes || []).length,
    fps: r3(fin(G?.perf?.fps ?? G?.fps, 60)),
    existingLots,
    buildEnvelope: { minX: -180, maxX: 180, minZ: -180, maxZ: 180, riverXMin: -28, riverXMax: -10 },
  });
}

export function validateSpec(spec, caps) {
  const errors = [], warnings = [];
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    return { ok: false, errors: ['spec must be a plain object'], warnings, riskLevel: 'high', bytes: 0, fpsCost: 0 };
  }
  scanSecurity(spec, 'spec', errors);
  const bytes = JSON.stringify(spec).length;
  if (bytes > BUDGETS.maxSpecBytes) errors.push('spec size (' + bytes + ' B) exceeds cap (' + BUDGETS.maxSpecBytes + ' B)');
  const typeInfo = CHANGE_TYPES[spec.type];
  if (!typeInfo) {
    errors.push('unknown change type: ' + String(spec.type));
    return { ok: false, errors, warnings, riskLevel: 'high', bytes, fpsCost: 0 };
  }
  if (!spec.title || typeof spec.title !== 'string' || spec.title.trim().length < 3) errors.push('spec.title must be at least 3 chars');
  if (!spec.payload || typeof spec.payload !== 'object' || Array.isArray(spec.payload)) {
    errors.push('spec.payload must be an object');
    return { ok: false, errors, warnings, riskLevel: 'high', bytes, fpsCost: typeInfo.fpsCost };
  }
  let riskLevel = typeInfo.baseRisk;
  const p = spec.payload;
  switch (spec.type) {
    case 'building_spec': {
      const kind = String(p.kind || '');
      if (!['shop', 'housing', 'civic', 'workshop', 'clinic'].includes(kind)) errors.push('building_spec.kind invalid: ' + kind);
      const floors = fin(p.floors, NaN);
      if (!Number.isInteger(floors) || floors < 1 || floors > 5) errors.push('building_spec.floors must be integer 1..5');
      const width = fin(p.width, NaN), depth = fin(p.depth, NaN);
      if (!(width >= 4 && width <= 22) || !(depth >= 4 && depth <= 22)) errors.push('building_spec.width/depth must be 4..22m');
      const x = fin(p.x, NaN), z = fin(p.z, NaN), env = caps.buildEnvelope;
      if (!Number.isFinite(x) || !Number.isFinite(z)) errors.push('building_spec.x and z must be finite');
      else {
        if (x < env.minX || x > env.maxX || z < env.minZ || z > env.maxZ) errors.push('building_spec (' + x + ',' + z + ') outside city world-fit envelope');
        if (x >= env.riverXMin && x <= env.riverXMax) errors.push('building_spec x=' + x + ' overlaps river channel');
        const radius = Math.max(width, depth) * 0.5 + 2;
        for (const lot of caps.existingLots) {
          const dist = Math.hypot(x - lot.x, z - lot.z);
          const need = radius + Math.min(lot.r, 6);
          if (dist < need) { errors.push('building_spec overlaps lot ' + lot.id + ' (dist ' + dist.toFixed(1) + 'm < ' + need.toFixed(1) + 'm)'); break; }
        }
      }
      const cost = fin(p.cost, 0);
      if (cost < 0 || cost > Math.max(500, caps.treasury * 0.15)) errors.push('building_spec.cost (' + cost + ') exceeds 15% treasury budget');
      break;
    }
    case 'citizen_routine': {
      if (!p.name || typeof p.name !== 'string') errors.push('citizen_routine.name required');
      const hour = fin(p.startHour, NaN), dur = fin(p.durationHours, NaN);
      if (!(hour >= 5 && hour <= 22)) errors.push('citizen_routine.startHour must be 5..22');
      if (!(dur >= 0.5 && dur <= 4)) errors.push('citizen_routine.durationHours must be 0.5..4');
      if (Math.abs(fin(p.moodDelta, 0)) > 3) errors.push('citizen_routine.moodDelta must be in [-3, 3]');
      const share = fin(p.targetShare, 0.15);
      if (!(share > 0 && share <= 0.5)) errors.push('citizen_routine.targetShare must be in (0, 0.5]');
      break;
    }
    case 'policy_program': {
      if (!p.name || typeof p.name !== 'string') errors.push('policy_program.name required');
      const cost = fin(p.cost, NaN);
      if (!Number.isFinite(cost) || cost < 0 || cost > Math.max(250, caps.treasury * 0.12)) errors.push('policy_program.cost (' + cost + ') out of treasury bounds');
      const dur = fin(p.durationDays, NaN);
      if (!Number.isInteger(dur) || dur < 3 || dur > 30) errors.push('policy_program.durationDays must be integer 3..30');
      const eff = p.effects || {};
      if (typeof eff !== 'object') errors.push('policy_program.effects must be an object');
      else {
        if (Math.abs(fin(eff.unempDelta, 0)) > 0.015) errors.push('policy_program.effects.unempDelta exceeds +-0.015');
        if (Math.abs(fin(eff.unrestDelta, 0)) > 2.5) errors.push('policy_program.effects.unrestDelta exceeds +-2.5');
        if (Math.abs(fin(eff.moodDelta, 0)) > 3.5) errors.push('policy_program.effects.moodDelta exceeds +-3.5');
        if (Math.abs(fin(eff.approvalDelta, 0)) > 3.0) errors.push('policy_program.effects.approvalDelta exceeds +-3.0');
      }
      if (cost <= 60) riskLevel = 'low';
      break;
    }
    case 'research_project': {
      if (!['cog', 'compute', 'mind'].includes(String(p.track || ''))) errors.push('research_project.track must be cog|compute|mind');
      const boost = fin(p.progressBoost, NaN);
      if (!(boost > 0 && boost <= 0.18)) errors.push('research_project.progressBoost must be in (0, 0.18]');
      const fundCost = fin(p.fundCost, 0);
      if (fundCost < 0 || fundCost > Math.max(20, caps.researchFund * 0.25)) errors.push('research_project.fundCost exceeds 25% research fund');
      break;
    }
    case 'media_format': {
      if (!p.outlet || typeof p.outlet !== 'string' || p.outlet.length < 3) errors.push('media_format.outlet required');
      if (!Number.isInteger(p.cadenceDays) || p.cadenceDays < 1 || p.cadenceDays > 14) errors.push('media_format.cadenceDays must be integer 1..14');
      const metrics = Array.isArray(p.metrics) ? p.metrics : [];
      const allowed = new Set(['bread', 'unemp', 'approval', 'mood', 'unrest', 'openShops', 'research', 'treasury']);
      if (!metrics.length || metrics.some((m) => !allowed.has(m))) errors.push('media_format.metrics must be non-empty subset of allowed metrics');
      break;
    }
    case 'item_product': {
      if (!p.name || typeof p.name !== 'string') errors.push('item_product.name required');
      const price = fin(p.price, NaN);
      if (!(price >= 0.5 && price <= 250)) errors.push('item_product.price must be 0.5..250');
      if (!['food', 'craft', 'book', 'tool', 'civic', 'apparel'].includes(String(p.category || ''))) errors.push('item_product.category invalid');
      break;
    }
    case 'param_tuning': {
      const bound = PARAM_BOUNDS[p.param];
      if (!bound) errors.push('param_tuning.param not in whitelisted PARAM_BOUNDS: ' + String(p.param));
      else {
        const delta = fin(p.delta, NaN);
        if (!Number.isFinite(delta) || delta === 0) errors.push('param_tuning.delta must be non-zero finite');
        else if (Math.abs(delta) > bound.maxDelta) errors.push('param_tuning.delta (' + delta + ') exceeds maxDelta (' + bound.maxDelta + ')');
        if (Math.abs(delta) <= bound.maxDelta * 0.5) riskLevel = 'low';
      }
      break;
    }
  }
  if (caps.activeForgeModules >= BUDGETS.maxActiveModules) warnings.push('active modules at cap (' + BUDGETS.maxActiveModules + ')');
  if (typeInfo.fpsCost > BUDGETS.maxFpsCostMs) errors.push('FPS cost exceeds budget');
  return { ok: errors.length === 0, errors, warnings, riskLevel, bytes, fpsCost: typeInfo.fpsCost };
}

function readParam(s, path) {
  switch (path) {
    case 'eco.wage': return fin(s.eco?.wage, 1);
    case 'eco.bread': return fin(s.eco?.bread ?? s.bread, 2);
    case 'eco.unemp': return fin(s.eco?.unemp, 0.06);
    case 'eco.sec.town.cap': return fin(s.eco?.sec?.town?.cap, 1);
    case 'eco.sec.food.cap': return fin(s.eco?.sec?.food?.cap, 1);
    case 'eco.sec.housing.cap': return fin(s.eco?.sec?.housing?.cap, 1);
    case 'eco.sec.ind.cap': return fin(s.eco?.sec?.ind?.cap, 1);
    case 'league.pace': return fin(s.league?.pace, 1);
    case 'league.attendanceBoost': return fin(s.league?.attendanceBoost, 1);
    case 's.mood': return fin(s.mood, 0);
    default: return null;
  }
}

function writeParam(s, path, val) {
  switch (path) {
    case 'eco.wage': s.eco ||= {}; s.eco.wage = val; break;
    case 'eco.bread': s.eco ||= {}; s.eco.bread = val; s.bread = val; break;
    case 'eco.unemp': s.eco ||= {}; s.eco.unemp = val; break;
    case 'eco.sec.town.cap': s.eco ||= {}; s.eco.sec ||= {}; s.eco.sec.town ||= {}; s.eco.sec.town.cap = val; break;
    case 'eco.sec.food.cap': s.eco ||= {}; s.eco.sec ||= {}; s.eco.sec.food ||= {}; s.eco.sec.food.cap = val; break;
    case 'eco.sec.housing.cap': s.eco ||= {}; s.eco.sec ||= {}; s.eco.sec.housing ||= {}; s.eco.sec.housing.cap = val; break;
    case 'eco.sec.ind.cap': s.eco ||= {}; s.eco.sec ||= {}; s.eco.sec.ind ||= {}; s.eco.sec.ind.cap = val; break;
    case 'league.pace': s.league ||= {}; s.league.pace = val; break;
    case 'league.attendanceBoost': s.league ||= {}; s.league.attendanceBoost = val; break;
    case 's.mood': s.mood = val; break;
  }
}

function executeOnState(targetS, statesArr, spec, moduleId, day) {
  const diff = [], snapshot = [], p = spec.payload;
  targetS.forge ||= { v: 1, buildings: [], routines: [], programs: [], media: [], items: [] };
  const F = targetS.forge;
  F.buildings ||= []; F.routines ||= []; F.programs ||= []; F.media ||= []; F.items ||= [];
  const rec = (path, before, after) => { diff.push({ path, before, after }); snapshot.push({ path, before }); };
  switch (spec.type) {
    case 'building_spec': {
      const b = { id: moduleId, name: spec.title, kind: p.kind, floors: p.floors, width: p.width, depth: p.depth, height: r3(p.floors * 3.6), x: r3(p.x), z: r3(p.z), footprint: r3(Math.max(p.width, p.depth) * 0.5), sector: p.sector || 'town', cost: fin(p.cost, 0), builtDay: day, open: true };
      F.buildings.push(b);
      rec('forge.buildings[' + moduleId + ']', null, { name: b.name, kind: b.kind, floors: b.floors, x: b.x, z: b.z });
      if (b.cost > 0 && targetS.money && Number.isFinite(targetS.money.treasury)) {
        const bt = r3(targetS.money.treasury);
        targetS.money.treasury = r3(Math.max(0, bt - b.cost));
        rec('money.treasury', bt, targetS.money.treasury);
      }
      if ((b.kind === 'shop' || b.kind === 'workshop') && targetS.town) {
        targetS.town.firms ||= {};
        const key = 'forge_' + moduleId;
        targetS.town.firms[key] = { key, name: b.name, owner: 'Engine Civic Trust', open: true, health: 0.78, sign: [b.name, 'Est. day ' + day + ' · Forge'], forgeId: moduleId };
        rec('town.firms[' + key + ']', null, b.name);
      }
      if (targetS.eco && Number.isFinite(targetS.eco.unemp)) {
        const bu = r3(targetS.eco.unemp);
        targetS.eco.unemp = r3(clamp(bu - 0.004, 0.005, 0.28));
        rec('eco.unemp', bu, targetS.eco.unemp);
      }
      break;
    }
    case 'citizen_routine': {
      const rt = { id: moduleId, name: p.name, startHour: p.startHour, durationHours: p.durationHours, moodDelta: r3(fin(p.moodDelta, 0.5)), targetShare: r3(fin(p.targetShare, 0.15)), place: String(p.place || 'Town Square'), createdDay: day, active: true };
      F.routines.push(rt);
      rec('forge.routines[' + moduleId + ']', null, { name: rt.name, startHour: rt.startHour, place: rt.place });
      const bm = r3(fin(targetS.mood, 0));
      targetS.mood = r3(clamp(bm + rt.moodDelta * 0.5, -50, 80));
      rec('s.mood', bm, targetS.mood);
      break;
    }
    case 'policy_program': {
      const prog = { id: moduleId, name: p.name, cost: fin(p.cost, 0), durationDays: p.durationDays, startDay: day, endDay: day + p.durationDays, effects: { ...(p.effects || {}) }, active: true };
      F.programs.push(prog);
      rec('forge.programs[' + moduleId + ']', null, { name: prog.name, cost: prog.cost, durationDays: prog.durationDays });
      if (prog.cost > 0 && targetS.money && Number.isFinite(targetS.money.treasury)) {
        const bt = r3(targetS.money.treasury);
        targetS.money.treasury = r3(Math.max(0, bt - prog.cost));
        rec('money.treasury', bt, targetS.money.treasury);
      }
      const eff = prog.effects;
      if (eff.unempDelta && targetS.eco) { const b = r3(fin(targetS.eco.unemp, 0.06)); targetS.eco.unemp = r3(clamp(b + fin(eff.unempDelta), 0.015, 0.28)); rec('eco.unemp', b, targetS.eco.unemp); }
      if (eff.moodDelta) { const b = r3(fin(targetS.mood, 0)); targetS.mood = r3(clamp(b + fin(eff.moodDelta), -50, 80)); rec('s.mood', b, targetS.mood); }
      if (eff.approvalDelta) { const b = r3(fin(targetS.approval, 50)); targetS.approval = r3(clamp(b + fin(eff.approvalDelta), 5, 95)); rec('s.approval', b, targetS.approval); }
      if (eff.unrestDelta && Array.isArray(statesArr) && statesArr.length) {
        const bAvg = r3(statesArr.reduce((a, st) => a + fin(st.unrest, 0), 0) / statesArr.length);
        for (const st of statesArr) if (typeof st.unrest === 'number') st.unrest = r3(clamp(st.unrest + fin(eff.unrestDelta), 0, 100));
        const aAvg = r3(statesArr.reduce((a, st) => a + fin(st.unrest, 0), 0) / statesArr.length);
        rec('states.unrest.avg', bAvg, aAvg);
      }
      break;
    }
    case 'research_project': {
      targetS.agi ||= { tracks: { cog: { i: 0, p: 0 }, compute: { i: 0, p: 0 }, mind: { i: 0, p: 0 } }, fund: 100, log: [] };
      const tr = targetS.agi.tracks?.[p.track];
      if (tr) {
        const bp = r3(fin(tr.i) + fin(tr.p));
        tr.p = r3(fin(tr.p) + fin(p.progressBoost, 0.05));
        while (tr.p >= 1) { tr.p = r3(tr.p - 1); tr.i = fin(tr.i) + 1; }
        rec('agi.tracks.' + p.track, bp, r3(fin(tr.i) + fin(tr.p)));
      }
      const fc = fin(p.fundCost, 0);
      if (fc > 0 && Number.isFinite(targetS.agi.fund)) { const bf = r3(targetS.agi.fund); targetS.agi.fund = r3(Math.max(0, bf - fc)); rec('agi.fund', bf, targetS.agi.fund); }
      break;
    }
    case 'media_format': {
      const m = { id: moduleId, title: spec.title, outlet: p.outlet, cadenceDays: p.cadenceDays, metrics: [...p.metrics], createdDay: day, lastPublishedDay: day, active: true };
      F.media.push(m);
      rec('forge.media[' + moduleId + ']', null, { outlet: m.outlet, cadenceDays: m.cadenceDays, metrics: m.metrics });
      break;
    }
    case 'item_product': {
      const it = { id: moduleId, name: p.name, category: p.category, price: r3(fin(p.price, 5)), maker: String(p.maker || 'Republic Guilds'), createdDay: day, active: true };
      F.items.push(it);
      rec('forge.items[' + moduleId + ']', null, { name: it.name, category: it.category, price: it.price });
      break;
    }
    case 'param_tuning': {
      const bound = PARAM_BOUNDS[p.param];
      const before = r3(readParam(targetS, p.param));
      const after = r3(clamp(before + fin(p.delta, 0), bound.min, bound.max));
      writeParam(targetS, p.param, after);
      rec(p.param, before, after);
      break;
    }
  }
  return { diff, snapshot };
}

function makeShadow(G) {
  const s = G?.career?.s || {};
  const pick = {
    day: fin(s.day, 1), bread: fin(s.bread, 2), mood: fin(s.mood, 0), approval: fin(s.approval, 50),
    money: { treasury: fin(s.money?.treasury, 1000) },
    eco: {
      bread: fin(s.eco?.bread ?? s.bread, 2), wage: fin(s.eco?.wage, 1), unemp: fin(s.eco?.unemp, 0.06),
      sec: {
        town: { cap: fin(s.eco?.sec?.town?.cap, 1) }, food: { cap: fin(s.eco?.sec?.food?.cap, 1) },
        housing: { cap: fin(s.eco?.sec?.housing?.cap, 1) }, ind: { cap: fin(s.eco?.sec?.ind?.cap, 1) },
      },
    },
    league: { pace: fin(s.league?.pace, 1), attendanceBoost: fin(s.league?.attendanceBoost, 1) },
    town: s.town ? { firms: {} } : null,
    agi: s.agi ? JSON.parse(JSON.stringify({ fund: fin(s.agi.fund, 100), tracks: s.agi.tracks || {} })) : null,
    forge: { v: 1, buildings: [], routines: [], programs: [], media: [], items: [] },
  };
  const states = (G?.seed?.states || []).map((st) => ({ n: st.n, unrest: fin(st.unrest, 0) }));
  return { s: pick, states };
}

export function dryRunSpec(G, spec, moduleId = 'dryrun') {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const caps = createCapabilities(G);
  const v = validateSpec(spec, caps);
  if (!v.ok) {
    const execMs = r3((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    return { ok: false, passed: false, errors: v.errors, warnings: v.warnings, riskLevel: v.riskLevel, diff: [], metrics: { execMs, fpsCost: v.fpsCost || 0, bytes: v.bytes || 0 } };
  }
  try {
    const shadow = makeShadow(G);
    const beforeBytes = JSON.stringify(shadow.s.forge).length;
    const { diff } = executeOnState(shadow.s, shadow.states, spec, moduleId, caps.day);
    const afterBytes = JSON.stringify(shadow.s.forge).length;
    const execMs = r3((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    const errors = [];
    if (!Number.isFinite(shadow.s.mood) || !Number.isFinite(shadow.s.approval) || !Number.isFinite(shadow.s.eco.unemp)) errors.push('post-dry-run invariant failed: non-finite core metric');
    if (execMs > BUDGETS.maxExecMs) errors.push('execution time (' + execMs + 'ms) exceeded budget (' + BUDGETS.maxExecMs + 'ms)');
    return { ok: errors.length === 0, passed: errors.length === 0, errors, warnings: v.warnings, riskLevel: v.riskLevel, diff, metrics: { execMs, fpsCost: v.fpsCost, bytes: Math.max(0, afterBytes - beforeBytes) + v.bytes } };
  } catch (e) {
    const execMs = r3((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    return { ok: false, passed: false, errors: ['dry-run exception: ' + String(e?.message || e)], warnings: v.warnings, riskLevel: 'high', diff: [], metrics: { execMs, fpsCost: v.fpsCost || 0, bytes: v.bytes || 0 } };
  }
}

export function applySpec(G, spec, moduleId) {
  const s = G?.career?.s;
  if (!s) return { ok: false, error: 'no active career state' };
  const dry = dryRunSpec(G, spec, moduleId);
  if (!dry.passed) return { ok: false, error: dry.errors.join('; '), dry };
  const statesArr = G?.seed?.states || [];
  const stateBackup = statesArr.map((st) => st.unrest);
  let res;
  try {
    res = executeOnState(s, statesArr, spec, moduleId, fin(s.day, 1));
    if (!Number.isFinite(fin(s.mood, 0)) || !Number.isFinite(fin(s.approval, 50))) throw new Error('live invariant violation after apply');
    return { ok: true, moduleId, appliedAtDay: fin(s.day, 1), diff: res.diff, revertSnapshot: { moduleId, type: spec.type, items: res.snapshot, stateUnrestBefore: stateBackup }, metrics: dry.metrics };
  } catch (e) {
    if (res?.snapshot) { try { revertSpec(G, { moduleId, type: spec.type, revertSnapshot: { moduleId, type: spec.type, items: res.snapshot, stateUnrestBefore: stateBackup } }); } catch (_) { /* */ } }
    return { ok: false, error: 'runtime apply error (auto-rolled back): ' + String(e?.message || e) };
  }
}

export function revertSpec(G, appliedRecord) {
  const s = G?.career?.s;
  if (!s || !appliedRecord?.revertSnapshot) return { ok: false, error: 'missing revertSnapshot' };
  const snap = appliedRecord.revertSnapshot, id = snap.moduleId, F = s.forge, diff = [];
  if (F) {
    for (const k of ['buildings', 'routines', 'programs', 'media', 'items']) {
      if (Array.isArray(F[k])) {
        const bl = F[k].length;
        F[k] = F[k].filter((x) => x.id !== id);
        if (F[k].length !== bl) diff.push({ path: 'forge.' + k + '[' + id + ']', before: 'active', after: null });
      }
    }
  }
  if (s.town?.firms && s.town.firms['forge_' + id]) { delete s.town.firms['forge_' + id]; diff.push({ path: 'town.firms[forge_' + id + ']', before: 'open', after: null }); }
  for (const item of (snap.items || [])) {
    if (item.path === 'money.treasury' && s.money && Number.isFinite(item.before)) { diff.push({ path: item.path, before: s.money.treasury, after: item.before }); s.money.treasury = item.before; }
    else if (item.path === 's.approval' && Number.isFinite(item.before)) { diff.push({ path: item.path, before: s.approval, after: item.before }); s.approval = item.before; }
    else if (item.path === 'agi.fund' && s.agi && Number.isFinite(item.before)) { diff.push({ path: item.path, before: s.agi.fund, after: item.before }); s.agi.fund = item.before; }
    else if (item.path.startsWith('agi.tracks.') && s.agi?.tracks && Number.isFinite(item.before)) {
      const tk = item.path.split('.')[2];
      if (s.agi.tracks[tk]) { const iv = Math.floor(item.before), pv = r3(item.before - iv); diff.push({ path: item.path, before: r3(fin(s.agi.tracks[tk].i) + fin(s.agi.tracks[tk].p)), after: item.before }); s.agi.tracks[tk].i = iv; s.agi.tracks[tk].p = pv; }
    } else if (item.path === 'states.unrest.avg' && Array.isArray(snap.stateUnrestBefore) && Array.isArray(G?.seed?.states)) {
      G.seed.states.forEach((st, idx) => { if (typeof snap.stateUnrestBefore[idx] === 'number') st.unrest = snap.stateUnrestBefore[idx]; });
      diff.push({ path: item.path, before: 'modified', after: item.before });
    } else if (PARAM_BOUNDS[item.path] && Number.isFinite(item.before)) {
      diff.push({ path: item.path, before: readParam(s, item.path), after: item.before });
      writeParam(s, item.path, item.before);
    }
  }
  return { ok: true, revertedAtDay: fin(s.day, 1), diff };
}

export function monitorApplied(G, appliedRecord, fpsSample = null, baselineFps = 60) {
  const s = G?.career?.s;
  const reasons = [];
  const fps = fpsSample != null ? fin(fpsSample, 60) : fin(G?.perf?.fps ?? G?.fps, 60);
  if (fps < BUDGETS.minSafeFps) reasons.push('FPS fell to ' + fps.toFixed(1) + ' (below ' + BUDGETS.minSafeFps + ')');
  else if (baselineFps - fps > BUDGETS.maxFpsDrop) reasons.push('FPS dropped by ' + (baselineFps - fps).toFixed(1) + ' (exceeds ' + BUDGETS.maxFpsDrop + ')');
  if (s) {
    if (s.eco && !Number.isFinite(fin(s.eco.unemp, 0))) reasons.push('eco.unemp became non-finite');
    if (!Number.isFinite(fin(s.mood, 0))) reasons.push('s.mood became non-finite');
    if (!Number.isFinite(fin(s.approval, 50))) reasons.push('s.approval became non-finite');
  }
  if (reasons.length) {
    const rev = revertSpec(G, appliedRecord);
    return { healthy: false, rolledBack: rev.ok, reasons, revert: rev };
  }
  return { healthy: true, rolledBack: false, reasons: [] };
}
