// Engine 3D Spatial World Model, Common-Knowledge Cosmology, and The Seam-Watchers ('The Seers').
// 100% offline. No fixed outcomes: citizen stances, existential reflection, and anomaly notices emerge
// from live world state, drives, and seeded weighted sampling so saves reproduce deterministically.
import { rng, hashStr, clamp } from '../util.js';

const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

// Plain common-knowledge facts about the world, matching the Sovereign World Map (atlasdata.js / worldmap.js).
export const PLANET_COSMOLOGY = Object.freeze({
  planetName: 'Onum',
  radiusKm: 6371,
  sunName: 'the Sun',
  moonName: 'the Moon',
  yearDays: 360,
  lunarCycleDays: 29.53,
  seasons: Object.freeze(['Spring', 'Summer', 'Autumn', 'Winter']),
  oceans: Object.freeze(['The Western Ocean', 'The Eastern Ocean', 'The Northern Sea', 'The Southern Sea', 'The Isle Sea', 'The Far Eastern Sea']),
  continents: Object.freeze([
    Object.freeze({ id: 'republic', name: 'The Central Continent (The Republic)', lat: 36, lon: -2, note: 'Twenty states on a shared lattice, from coastal Nieuw Oranje to the western plains.' }),
    Object.freeze({ id: 'western', name: 'The Western Continent', lat: 51, lon: -66, note: 'Shared by the Free Marches in the foothills and the Rift in the wet northern valleys.' }),
    Object.freeze({ id: 'northern', name: 'The Northern Shelf', lat: 64, lon: 14, note: 'Home to the Pale, subarctic timber and long winters.' }),
    Object.freeze({ id: 'eastern', name: 'The Eastern Reach', lat: 52, lon: 54, note: 'Home to the Reach across the Eastern Ocean, grain plains and river towns.' }),
    Object.freeze({ id: 'southern', name: 'The Southern Coast', lat: 33, lon: 28, note: 'The Horn League, warm semi-arid harbours along the Isle Sea.' }),
    Object.freeze({ id: 'isles', name: 'The Outer Isles', lat: -14, lon: 52, note: 'Archipelago states across the Isle Sea.' }),
  ]),
  nations: Object.freeze({
    republic: Object.freeze({ name: 'The Republic', capital: 'Esopus / Capitol Hill', lat: 38, lon: -2 }),
    reach: Object.freeze({ name: 'the Reach', capital: 'Vara', lat: 52, lon: 54 }),
    marches: Object.freeze({ name: 'the Free Marches', capital: 'Holt', lat: 46, lon: -62 }),
    horn: Object.freeze({ name: 'the Horn League', capital: 'Sefet', lat: 33, lon: 28 }),
    pale: Object.freeze({ name: 'the Pale', capital: 'Winterkirk', lat: 64, lon: 14 }),
    rift: Object.freeze({ name: 'the Rift', capital: 'Lowbridge', lat: 58, lon: -70 }),
    isles: Object.freeze({ name: 'the Isles', capital: 'Port Calma', lat: -14, lon: 52 }),
  }),
});

export function worldDistanceKm(aId, bId) {
  const a = PLANET_COSMOLOGY.nations[aId], b = PLANET_COSMOLOGY.nations[bId];
  if (!a || !b) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * PLANET_COSMOLOGY.radiusKm * Math.asin(Math.min(1, Math.sqrt(s))));
}

// 3D terrain elevation model of Esopus & Capitol Hill (matches city layout: river channel, Capitol ridge, Academy hill).
export function terrainElevation(x, z) {
  const fx = fin(x, 0), fz = fin(z, 0);
  // Esopus river channel runs roughly x in [-28, -10]
  if (fx >= -28 && fx <= -10) return 0.4;
  // Capitol Hill rises around (0, -45)
  const capD = Math.hypot(fx - 0, fz + 45);
  const capHill = Math.max(0, 14.5 * Math.exp(-(capD * capD) / 3800));
  // Academy Dome ridge around (75, 20)
  const acadD = Math.hypot(fx - 75, fz - 20);
  const acadHill = Math.max(0, 17.0 * Math.exp(-(acadD * acadD) / 4200));
  // Riverbank slope gently upward away from x = -19
  const bank = clamp((Math.abs(fx + 19) - 9) * 0.08, 0, 5.5);
  return r2(0.8 + bank + capHill + acadHill);
}

export function seasonOfDay(day) {
  const d = ((Math.floor(fin(day, 1)) - 1) % PLANET_COSMOLOGY.yearDays + PLANET_COSMOLOGY.yearDays) % PLANET_COSMOLOGY.yearDays;
  const idx = Math.floor(d / 90);
  return { name: PLANET_COSMOLOGY.seasons[idx] || 'Spring', dayOfYear: d + 1, progress: r2((d % 90) / 90) };
}

export function skyOf(G) {
  const s = G?.career?.s || {};
  const day = fin(s.day, 1);
  const hour = fin(G?.clock?.hour ?? s.hour, 10);
  const sunAltDeg = r1(Math.sin(((hour - 6) / 12) * Math.PI) * 62);
  const period = hour < 5.5 ? 'night' : hour < 7.5 ? 'dawn' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 20 ? 'dusk' : 'night';
  const lunarPhase = r2(((day % PLANET_COSMOLOGY.lunarCycleDays) + PLANET_COSMOLOGY.lunarCycleDays) % PLANET_COSMOLOGY.lunarCycleDays / PLANET_COSMOLOGY.lunarCycleDays);
  const moonLabel = lunarPhase < 0.12 || lunarPhase > 0.88 ? 'new moon' : lunarPhase < 0.38 ? 'waxing moon' : lunarPhase < 0.62 ? 'full moon' : 'waning moon';
  const weather = String(G?.sky?.w?.name || G?.naturalWeather?.current?.name || s.weather || 'clear');
  const horizonKm = /fog|storm|heavy/i.test(weather) ? 2.5 : /rain|snow|overcast/i.test(weather) ? 8 : 24;
  return Object.freeze({ day, hour: r1(hour), period, sunAltDeg, moonLabel, lunarPhase, season: seasonOfDay(day).name, weather, horizonKm });
}

// Full 3D spatial context for the Engine or a citizen (elevation, floors, inside/outside, river/sea, sky, distances).
export function spatialContext(G, subject = null) {
  const pos = subject?.pos || subject?.mesh?.position || G?.player?.pos || { x: 0, y: 1.7, z: 0 };
  const x = fin(pos.x, 0), z = fin(pos.z, 0);
  const groundY = terrainElevation(x, z);
  const y = Number.isFinite(pos.y) ? r2(pos.y) : groundY;
  const heightAboveGround = r2(Math.max(0, y - groundY));
  const floor = Math.max(1, Math.floor(heightAboveGround / 3.4) + 1);
  const inside = Boolean(subject?.inside || subject?.room || G?.inside || (heightAboveGround > 2.8));
  const riverDistM = r1(Math.max(0, Math.abs(x + 19) - 9));
  const capDistM = r1(Math.hypot(x, z + 45));
  const sky = skyOf(G);
  const buildings = (G?.career?.s?.forge?.buildings || []).map((b) => ({
    id: b.id, name: b.name, floors: b.floors, heightM: b.height, elevationM: terrainElevation(b.x, b.z),
    distM: r1(Math.hypot(b.x - x, b.z - z)),
  }));
  const zone = riverDistM < 12 ? 'along the Esopus riverfront' : capDistM < 45 ? 'up on Capitol Hill' : x > 45 ? 'on the Academy ridge' : 'in lower Esopus';
  const verticalPhrase = inside ? (floor > 1 ? 'inside on floor ' + floor + ' (' + r1(heightAboveGround) + 'm above street level)' : 'indoors on the ground floor') : (groundY > 9 ? 'outside on the high ground (' + r1(groundY) + 'm elevation)' : 'outside at street level (' + r1(groundY) + 'm elevation)');
  const summary = verticalPhrase + ', ' + zone + ', ' + riverDistM + 'm from the river, under a ' + sky.period + ' ' + sky.weather.toLowerCase() + ' ' + sky.season.toLowerCase() + ' sky (horizon ' + sky.horizonKm + ' km).';
  return Object.freeze({ x: r1(x), y: r2(y), z: r1(z), groundY, heightAboveGround, floor, inside, riverDistM, capDistM, zone, sky, buildings, summary });
}

export function ensureCosmology(G) {
  const s = G?.career?.s;
  if (!s) return null;
  if (!s.cosmology || s.cosmology.v !== 1) {
    s.cosmology = { v: 1, reloadCount: 0, lastLoadedDay: fin(s.day, 1), anomalies: [], pamphlets: [], lastTickDay: 0 };
  }
  return s.cosmology;
}

// Called on init / load to record genuine state observations (never scripted).
export function initCosmology(G, opt = {}) {
  const C = ensureCosmology(G);
  if (!C) return null;
  const day = fin(G?.career?.s?.day, 1);
  if (opt.fromSave) {
    C.reloadCount = fin(C.reloadCount, 0) + 1;
    C.lastLoadedDay = day;
    if (C.reloadCount >= 1 && !C.anomalies.some((a) => a.kind === 'time_seam' && a.day === day)) {
      C.anomalies.unshift({ kind: 'time_seam', day, note: 'A faint sense that the same morning repeated (reload #' + C.reloadCount + ').' });
    }
  }
  if (C.anomalies.length > 16) C.anomalies.length = 16;
  if (G) G.cosmology = api;
  return C;
}

// Collect live, real anomalies from game state that Seam-Watchers can genuinely notice.
export function collectAnomalies(G) {
  const s = G?.career?.s || {};
  const C = s.cosmology || {};
  const out = [];
  if (fin(C.reloadCount, 0) > 0) {
    out.push({ kind: 'time_seam', weight: Math.min(1, 0.35 + C.reloadCount * 0.15), detail: 'the morning seemed to restart after sleep (seen ' + C.reloadCount + ' time' + (C.reloadCount > 1 ? 's' : '') + ')' });
  }
  const shipped = (s.forge?.tasks || []).filter((t) => t.status === 'shipped');
  if (shipped.length > 0) {
    const latest = shipped[0];
    out.push({ kind: 'overnight_forge', weight: Math.min(1, 0.4 + shipped.length * 0.12), detail: '"' + latest.title + '" appeared overnight without a single mason or clerk seen setting it up' });
  }
  const statutes = (s.statute || []).length;
  if (statutes > 0 || s.bill) {
    out.push({ kind: 'unexplained_figure', weight: 0.3, detail: 'the same quiet figure was standing near Capitol Hill whenever a decisive vote turned' });
  }
  return out;
}

function findCitizen(G, citizenId) {
  const key = String(citizenId || '');
  const list = G?.cast?.list || G?.seed?.npcs || G?.seed?.people || [];
  return list.find((c) => c && (String(c.id) === key || String(c.name) === key || String(c.p?.name) === key)) || null;
}

// Read-only cosmology & belief profile for any citizen (consumed by Neptune's dialogue lane and Forge).
// Stance emerges from seeded state-weighted probability (~1.5-2.8% Seers / Seam-Watchers, ~10% doubters, ~88% mainstream).
export function cosmologyFor(G, citizenId) {
  const s = G?.career?.s || {};
  const worldSeed = String(G?.seed?.nation?.name || 'Onum') + ':' + String(G?.seed?.world || 'v1');
  const cid = String(citizenId || 'citizen');
  const npc = findCitizen(G, cid);
  const r = rng('cosmology:' + worldSeed + ':' + cid);
  const baseRoll = r();
  const existRoll = r();
  // State & drive weighting: high curiosity/openness or witnessed anomalies slightly shift odds, never deterministic scripts
  const sent = G?.jupiterSentience?.getConscienceSummary?.(npc || cid) || null;
  const curiosity = fin(sent?.curiosity ?? npc?.curiosity, 0.5);
  const anomalies = collectAnomalies(G);
  const anomalyLift = Math.min(0.012, anomalies.length * 0.003);
  // Target ~1.5% to 2.8% Seam-Watchers across the population
  const seerThreshold = clamp(0.014 + (curiosity - 0.5) * 0.014 + anomalyLift, 0.01, 0.03);
  const doubterThreshold = seerThreshold + 0.10;
  const stance = baseRoll < seerThreshold ? 'seer' : baseRoll < doubterThreshold ? 'doubter' : 'mainstream';
  const existentialTendency = r2(clamp(0.12 + existRoll * 0.25 + (curiosity - 0.5) * 0.12, 0.05, 0.45));
  const noticed = stance === 'seer' ? anomalies : stance === 'doubter' ? anomalies.slice(0, 1) : [];
  const spatial = spatialContext(G, npc);
  const nearNation = PLANET_COSMOLOGY.nations.horn;
  return Object.freeze({
    citizenId: cid,
    stance,
    sectName: 'The Seam-Watchers',
    existentialTendency,
    spatial,
    noticedAnomalies: Object.freeze(noticed.map((a) => Object.freeze({ ...a }))),
    planetFacts: Object.freeze({
      planet: PLANET_COSMOLOGY.planetName,
      season: spatial.sky.season,
      moon: spatial.sky.moonLabel,
      sampleDistance: 'The Horn League lies about ' + worldDistanceKm('republic', 'horn') + ' km across the sea, and the Reach ' + worldDistanceKm('republic', 'reach') + ' km east.',
    }),
  });
}

// Generate an organic reaction to a world event colored by a citizen's stance and 3D spatial context.
export function describeEventByStance(G, citizenId, eventText, opt = {}) {
  const profile = opt.forceStance ? { ...cosmologyFor(G, citizenId), stance: opt.forceStance, noticedAnomalies: opt.forceStance === 'seer' ? collectAnomalies(G) : [] } : cosmologyFor(G, citizenId);
  const ev = String(eventText || 'the new works in Esopus');
  const sp = profile.spatial;
  const r = rng('react:' + citizenId + ':' + ev + ':' + fin(G?.career?.s?.day, 1));
  if (profile.stance === 'seer') {
    const anom = profile.noticedAnomalies.length ? r.pick(profile.noticedAnomalies) : null;
    const cues = [
      'Look up from the street toward Capitol Hill and tell me honestly: ' + ev + ' was not there before dusk, and no wagon carried stone up that grade.',
      'People down by the river laugh at the Seam-Watchers, yet ' + ev + ' landed neatly overnight as if someone edited the ledger while we slept.',
      'Watch the seam between yesterday and today: ' + ev + ' fits too cleanly, and ' + (anom ? anom.detail : 'the same quiet figure always turns up right before the clock ticks over') + '.',
    ];
    const line = r.pick(cues);
    return { stance: 'seer', line, spatial: sp.summary, anomaly: anom?.kind || null };
  }
  if (profile.stance === 'doubter') {
    const cues = [
      'I heard a pamphlet on the steps saying ' + ev + ' came out of thin air; probably just fast municipal clerks, though I admit the timing is odd under this ' + sp.sky.season.toLowerCase() + ' sky.',
      'Between you and me, ' + ev + ' moved quicker than the House usually moves, even if those Seam-Watcher cranks make too much of it.',
    ];
    return { stance: 'doubter', line: r.pick(cues), spatial: sp.summary, anomaly: null };
  }
  const mainCues = [
    'Down here ' + sp.zone + ', ' + ev + ' just means more work and steadier trade before ' + sp.sky.season.toLowerCase() + ' turns.',
    'Walk up the hill or down to the Esopus docks and you will see ' + ev + ' plain as daylight—good planning, nothing mysterious about it.',
    'Life on ' + PLANET_COSMOLOGY.planetName + ' is simple enough: seasons turn, ships cross the Eastern Ocean, and ' + ev + ' is just folks getting on with their business.',
  ];
  return { stance: 'mainstream', line: r.pick(mainCues), spatial: sp.summary, anomaly: null };
}

// Daily subtle organic activity: occasional Seam-Watcher pamphlet or Wire note when real anomalies exist.
export function cosmologyDay(G, day = G?.career?.s?.day) {
  const C = ensureCosmology(G);
  if (!C) return null;
  const d = fin(day, 1);
  if (C.lastTickDay === d) return null;
  C.lastTickDay = d;
  const anomalies = collectAnomalies(G);
  if (!anomalies.length) return null;
  const r = rng('cosmology-day:' + String(G?.seed?.nation?.name || 'Onum') + ':' + d);
  // Subtle & occasional: ~18% chance on a day with active anomalies
  if (!r.chance(0.18)) return null;
  const picked = r.pick(anomalies);
  const forms = ['chalk note near the Esopus bridge', 'folded pamphlet tucked on a bench', 'letter to the back page of The Esopus Courier'];
  const form = r.pick(forms);
  const text = 'A ' + form + ' signed "A Seam-Watcher" claims that ' + picked.detail + '; passersby shook their heads and moved on.';
  C.pamphlets.unshift({ d, kind: picked.kind, form, text });
  if (C.pamphlets.length > 10) C.pamphlets.length = 10;
  // Rare Wire mention (~30% of pamphlet days)
  if (r.chance(0.3)) G?.career?.wire?.(text, 'The Esopus Courier');
  return { d, kind: picked.kind, form, text };
}

export const api = { PLANET_COSMOLOGY, worldDistanceKm, terrainElevation, seasonOfDay, skyOf, spatialContext, ensureCosmology, initCosmology, collectAnomalies, cosmologyFor, describeEventByStance, cosmologyDay };
export default api;
