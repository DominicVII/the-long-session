// JAP-95: Natural atmospheric weather simulation.
//
// The weather is a physical thing that happens, not the mood of the country. Nothing in this file reads national
// mood, approval, unrest, politics, story or lore: the only inputs are the calendar (day, minute), the hour, and a
// fixed climate seed taken from the world's identity. The same seed, day and hour always give the same weather.
//
// Model (deterministic, evaluated on an absolute-hour axis so it is continuous and never flickers):
//   * seasonal normals from day-of-year for a humid-continental / temperate Northeast climate, lagged behind the
//     solstices (cold snowy winters, shifting springs, warm humid summers, clear cool autumns);
//   * synoptic barometric pressure as multi-octave smooth noise (985-1035 hPa): ridges (highs) and troughs (lows)
//     that persist for days, plus travelling frontal waves;
//   * fronts from the pressure tendency and thermal advection (cold front: rising pressure with cold advection;
//     warm front: falling pressure with warm advection);
//   * diurnal temperature curve: coolest just before dawn, warmest mid-afternoon, damped by cloud;
//   * dewpoint, relative humidity, wind from the pressure gradient and frontal passage, visibility and fog,
//     precipitation type from surface temperature (rain / mix / snow), summer afternoon convective thunderstorms
//     when instability and dewpoint line up;
//   * a 3-day forecast read from the same approaching pressure systems.
// Foreign nations run their own independent copies of the same physics with their own climate zone and seed.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function hashSeed(str) {
  let h = 2166136261 >>> 0; const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function lattice(i, seed) {
  let h = (Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(seed | 0, 0x165667b1)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, seed) {
  const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  return lerp(lattice(i, seed), lattice(i + 1, seed), u) * 2 - 1;
}

export const CLIMATE_ZONES = {
  humid_continental: { name: 'Humid continental', tMean: 50, tAmp: 23, lag: 24, precip: 1.0, humid: 0, storm: 1.0, diurnal: 18, wind: 1.0 },
  subarctic:         { name: 'Subarctic plateau', tMean: 32, tAmp: 30, lag: 22, precip: 0.9, humid: -8, storm: 0.35, diurnal: 20, wind: 1.15 },
  highland:          { name: 'Highland cantons', tMean: 45, tAmp: 18, lag: 26, precip: 1.2, humid: -2, storm: 0.8, diurnal: 20, wind: 1.2 },
  continental_basin: { name: 'Inland river basin', tMean: 52, tAmp: 24, lag: 24, precip: 1.0, humid: 2, storm: 1.1, diurnal: 19, wind: 0.9 },
  continental_plain: { name: 'Continental grain plain', tMean: 49, tAmp: 27, lag: 22, precip: 0.85, humid: -3, storm: 1.25, diurnal: 22, wind: 1.35 },
  mediterranean:     { name: 'Warm strait coast', tMean: 64, tAmp: 15, lag: 30, precip: 0.8, humid: 6, storm: 0.9, diurnal: 14, wind: 0.95, wetWinter: true },
  maritime:          { name: 'Maritime archipelago', tMean: 56, tAmp: 11, lag: 38, precip: 1.25, humid: 6, storm: 0.6, diurnal: 10, wind: 1.4 },
};
export const NATION_CLIMATES = {
  home: 'humid_continental', aurelis: 'humid_continental',
  pale: 'subarctic', marches: 'highland', rift: 'continental_basin', reach: 'continental_plain', horn: 'mediterranean', isles: 'maritime',
};

const MONTH_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const SEASON_OF_MONTH = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
export function dayOfYear(day) { return (((Math.floor(day) - 1) % 365) + 365) % 365; }   // 0 = 1 January
export const absHour = (day, minute) => (Math.floor(day) - 1) * 24 + (((minute % 1440) + 1440) % 1440) / 60;
function monthOf(doy) { let m = 0; while (m < 11 && doy >= MONTH_START[m + 1]) m++; return m; }

function sunTimes(doy) {
  const decl = 23.44 * Math.sin(TAU * (doy - 80) / 365), lat = 42 * Math.PI / 180, d = decl * Math.PI / 180;
  const c = clamp(-Math.tan(lat) * Math.tan(d), -1, 1), ha = Math.acos(c) * 12 / Math.PI;
  return { rise: 12 - ha, set: 12 + ha };
}

function pressureAt(H, seed) {
  const slow = vnoise(H / (24 * 6.5), seed + 11);
  const syn = vnoise(H / (24 * 3.1), seed + 23);
  const front = vnoise(H / (24 * 1.25), seed + 37);
  const fine = vnoise(H / 9, seed + 53);
  return clamp(1014.5 + 11.5 * slow + 10.5 * syn + 4.5 * front + 1.2 * fine, 985, 1035);
}
function airMassAt(H, seed, doy) {
  const a = vnoise(H / (24 * 3.4) + 0.37, seed + 71), b = vnoise(H / (24 * 1.6), seed + 83);
  const seasonAmp = 1 + 0.45 * Math.cos(TAU * (doy - 15) / 365);
  return (7.5 * a + 3.0 * b) * seasonAmp;
}
function moistAt(H, seed) {
  return clamp(0.5 + 0.42 * vnoise(H / (24 * 2.2) + 0.2, seed + 97) + 0.15 * vnoise(H / 20, seed + 101), 0, 1);
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compassOf = (deg) => COMPASS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];

export function atmosphereAt(zoneKey, day, minute, seed = 1) {
  const zk = zoneKey in CLIMATE_ZONES ? zoneKey : 'humid_continental';
  const zone = CLIMATE_ZONES[zk];
  const doy = dayOfYear(day), H = absHour(day, minute), hour = (((minute % 1440) + 1440) % 1440) / 60;
  const p = pressureAt(H, seed);
  const pPrev = pressureAt(H - 3, seed), pNext = pressureAt(H + 3, seed);
  const tend = p - pPrev;
  const anomaly = airMassAt(H, seed, doy);
  const advect = anomaly - airMassAt(H - 6, seed, doy);

  const season = Math.cos(TAU * (doy - 196 - (zone.lag - 24)) / 365);   // +1 mid-summer normal
  const tNormal = zone.tMean + zone.tAmp * season;
  const sun = sunTimes(doy), tMin = sun.rise - 0.6, tMax = 15.2;
  let dphase;
  if (hour >= tMin && hour <= tMax) dphase = -Math.cos(Math.PI * (hour - tMin) / (tMax - tMin));
  else { const h2 = hour > tMax ? hour : hour + 24; dphase = Math.cos(Math.PI * (h2 - tMax) / (24 + tMin - tMax)); }
  const summer = smooth(-0.2, 0.8, season);

  const lowK = clamp((1013 - p) / 16, -1.2, 1.6);
  const moist = moistAt(H, seed);
  const falling = clamp(-tend / 3.5, 0, 1.5), rising = clamp(tend / 3.5, 0, 1.5);

  let front = null;
  if (tend < -1.6 && advect > 0.6 && lowK > -0.2) front = 'warm';
  if (tend > 1.8 && advect < -0.6) front = 'cold';
  const trough = tend < -0.8 || (pNext - p) > 2.2;

  let cloud = 0.40 + 0.36 * lowK + 0.22 * (moist - 0.5) + 0.18 * falling + 0.10 * vnoise(H / 7, seed + 131);
  if (front === 'warm') cloud += 0.22;
  if (front === 'cold') cloud += 0.12;
  if (rising > 0.6 && advect < 0) cloud -= 0.18 * rising;
  cloud = clamp(cloud, 0.02, 1);

  const dAmp = zone.diurnal * (1 - 0.55 * cloud) * 0.5;
  const tempF = tNormal + anomaly + dphase * dAmp;

  let lift = clamp(0.55 * Math.max(0, lowK) + 0.45 * falling + (front ? 0.35 : 0) + (trough ? 0.15 : 0), 0, 1.6);
  let precipRate = clamp((lift - 0.28) / 0.55, 0, 1) * clamp((moist - 0.15) / 0.45, 0, 1) * zone.precip;
  if (zone.wetWinter) precipRate *= 1 + 0.5 * clamp(-season, 0, 1) - 0.35 * summer;
  precipRate = clamp(precipRate, 0, 1);

  const aftK = Math.exp(-Math.pow((hour - 16.2) / 2.6, 2));
  const stormCell = vnoise(Math.floor(day) + 0.5, seed + 149) * 0.5 + 0.5;
  let convection = 0;
  if (summer > 0.25) convection = clamp((summer - 0.25) / 0.5, 0, 1) * aftK * zone.storm * stormCell
    * clamp((moist - 0.45) / 0.35, 0, 1) * (front === 'cold' || falling > 0.3 ? 1.25 : 0.8) * (lowK > -0.7 ? 1 : 0.4);
  convection = clamp(convection * 1.6, 0, 1);
  const thunder = convection > 0.55;
  if (thunder) { precipRate = Math.max(precipRate, 0.55 + 0.45 * convection); cloud = Math.max(cloud, 0.8); }

  const dewDep = lerp(24, 3, moist) * (1 - 0.6 * precipRate) + 4 * (1 - moist) * (1 - cloud);
  const dewF = Math.min(tempF, tempF - Math.max(1, dewDep) + zone.humid);
  const es = (f) => { const c = (f - 32) / 1.8; return Math.exp(17.625 * c / (243.04 + c)); };
  const rh = clamp(100 * es(dewF) / es(tempF), 5, 100);

  const grad = Math.abs(pNext - pPrev) / 6;
  let windMph = (3 + 11 * grad + 5 * Math.max(0, lowK) + (front === 'cold' ? 5 : 0) + (thunder ? 8 * convection : 0)) * zone.wind;
  windMph *= 0.85 + 0.3 * (vnoise(H / 1.5, seed + 163) * 0.5 + 0.5);
  windMph = clamp(windMph, 0, 60);
  let windDeg;
  if (front === 'cold' || (rising > 0.5 && advect < 0)) windDeg = 300 + 25 * vnoise(H / 12, seed + 167);
  else if (falling > 0.3 || front === 'warm') windDeg = 150 + 40 * vnoise(H / 12, seed + 173) + 30 * falling;
  else if (lowK < -0.3) windDeg = 20 + 60 * vnoise(H / 18, seed + 179);
  else windDeg = 250 + 50 * vnoise(H / 14, seed + 181);
  windDeg = ((windDeg % 360) + 360) % 360;

  let ptype = 'none';
  if (precipRate > 0.04) ptype = tempF <= 31 ? 'snow' : tempF < 35 ? 'mix' : 'rain';
  if (thunder && ptype !== 'none' && tempF > 35) ptype = 'rain';

  const night = hour < sun.rise + 2.5 || hour > sun.set + 1 ? 1 : 0;
  let fog = 0;
  if (rh > 86 && windMph < 8 && precipRate < 0.1) fog = clamp((rh - 86) / 8, 0, 1) * (0.35 + 0.65 * night) * (1 - 0.5 * smooth(2, 7, windMph));
  const visMi = clamp(10 * (1 - 0.85 * fog) * (1 - 0.7 * precipRate) * (ptype === 'snow' ? 0.6 : 1), 0.1, 10);

  let key, label;
  if (thunder) { key = 'storm'; label = 'Thunderstorm'; }
  else if (ptype === 'snow') { key = precipRate > 0.7 || windMph > 25 ? 'storm' : 'snow'; label = key === 'storm' ? 'Snow squalls' : precipRate > 0.35 ? 'Snow' : 'Light snow'; }
  else if (ptype === 'mix') { key = 'rain'; label = 'Wintry mix'; }
  else if (ptype === 'rain') { key = precipRate > 0.75 ? 'storm' : 'rain'; label = key === 'storm' ? 'Heavy rain' : precipRate > 0.3 ? 'Rain' : 'Drizzle'; }
  else if (fog > 0.35) { key = 'fog'; label = 'Fog'; }
  else if (cloud > 0.8) { key = 'cloudy'; label = 'Overcast'; }
  else if (cloud > 0.35) { key = 'cloudy'; label = cloud > 0.6 ? 'Mostly cloudy' : 'Partly cloudy'; }
  else { key = 'clear'; label = cloud > 0.18 ? 'Mostly clear' : 'Clear'; }

  const system = lowK > 0.25 ? 'low' : lowK < -0.25 ? 'high' : 'neutral';
  const trend = tend < -1 ? 'falling' : tend > 1 ? 'rising' : 'steady';

  return {
    zone: zk, day: Math.floor(day), doy, hour: +hour.toFixed(3), season: SEASON_OF_MONTH[monthOf(doy)],
    pressureHpa: +p.toFixed(2), pressureInHg: +(p * 0.02953).toFixed(2), tendency3h: +tend.toFixed(2), trend, system, front,
    tempF: +tempF.toFixed(1), dewpointF: +dewF.toFixed(1), humidity: Math.round(rh),
    cloud: +cloud.toFixed(3), precipRate: +precipRate.toFixed(3), precip: ptype, convection: +convection.toFixed(3), thunder,
    snow: ptype === 'snow' ? +precipRate.toFixed(3) : ptype === 'mix' ? +(precipRate * 0.5).toFixed(3) : 0,
    windMph: +windMph.toFixed(1), windDeg: Math.round(windDeg), windCompass: compassOf(windDeg),
    fog: +fog.toFixed(3), visibilityMi: +visMi.toFixed(1), key, label,
    sunrise: +sun.rise.toFixed(2), sunset: +sun.set.toFixed(2),
  };
}

export function forecastFrom(zoneKey, day, minute, seed = 1, days = 3) {
  const out = [], names = ['Today', 'Tomorrow'];
  for (let d = 0; d < days; d++) {
    const D = Math.floor(day) + d;
    let hi = -999, lo = 999, wet = 0, snowy = 0, stormy = 0, cloudy = 0, pSum = 0, n = 0, foggy = 0, windy = 0;
    for (let h = 0; h < 24; h += 1) {
      const a = atmosphereAt(zoneKey, D, h * 60 + 30, seed);
      hi = Math.max(hi, a.tempF); lo = Math.min(lo, a.tempF); pSum += a.pressureHpa; n++;
      if (a.precip !== 'none') { wet++; if (a.precip !== 'rain') snowy++; }
      if (a.thunder) stormy++;
      if (a.fog > 0.35) foggy++;
      if (a.windMph > 22) windy++;
      cloudy += a.cloud;
    }
    const noon = atmosphereAt(zoneKey, D, 12 * 60, seed);
    const pPrevDay = atmosphereAt(zoneKey, D - 1, 12 * 60, seed).pressureHpa;
    let summary;
    if (stormy >= 1) summary = 'Afternoon thunderstorms';
    else if (wet >= 3) summary = snowy > wet / 2 ? (windy ? 'Snow, windy at times' : 'Snow likely') : 'Rain likely';
    else if (wet >= 1) summary = snowy ? 'A chance of snow showers' : 'A chance of showers';
    else if (foggy >= 2) summary = 'Fog early, then ' + (cloudy / n > 0.5 ? 'cloudy' : 'clearing');
    else if (cloudy / n > 0.7) summary = 'Mostly cloudy';
    else if (cloudy / n > 0.35) summary = 'Partly cloudy';
    else summary = 'Clear';
    const pm = pSum / n;
    out.push({ day: D, name: names[d] || 'In ' + d + ' days', hi: Math.round(hi), lo: Math.round(lo), summary,
      pressureHpa: +pm.toFixed(1), pressureTrend: pm - pPrevDay < -2 ? 'falling' : pm - pPrevDay > 2 ? 'rising' : 'steady',
      system: noon.system, front: noon.front, wetHours: wet });
  }
  return out;
}

// ---------------------------------------------------------------- regional / national helpers
export function getRegionWeather(climateZone, dayOrDoy, hour = 12, opts = {}) {
  const day = opts.dayOfYear ? Math.floor(dayOrDoy) + 1 : Math.floor(dayOrDoy);
  const seed = opts.seed ?? hashSeed('zone:' + climateZone);
  return atmosphereAt(climateZone, day, hour * 60, seed);
}
export function nationSeed(nationId, worldSeed = 1) { return (hashSeed('nation:' + String(nationId)) ^ Math.imul(worldSeed >>> 0, 0x9e3779b1)) >>> 0; }
function liveClock() {
  const G = typeof window !== 'undefined' ? window.__onu : null;
  const c = G?.clock; if (c && Number.isFinite(c.day)) return { day: c.day, minute: c.minute || 0 };
  return { day: 1, minute: 720 };
}
export function getNationWeather(nationId, day = null, hour = null, worldSeed = null) {
  const id = String(nationId || 'home');
  const zone = NATION_CLIMATES[id] || (id in CLIMATE_ZONES ? id : 'humid_continental');
  const now = liveClock();
  const D = day ?? now.day, Hh = hour ?? now.minute / 60;
  const ws = worldSeed ?? (LIVE ? LIVE.seed : 1);
  const seed = (id === 'home' || id === 'aurelis') ? ws : nationSeed(id, ws);
  const a = atmosphereAt(zone, D, Hh * 60, seed);
  return { nation: id, ...a, forecast: forecastFrom(zone, D, Hh * 60, seed) };
}
export function allNationWeather(day = null, hour = null, worldSeed = null) {
  const out = {};
  for (const id of Object.keys(NATION_CLIMATES)) if (id !== 'aurelis') out[id] = getNationWeather(id, day, hour, worldSeed);
  return out;
}

// ---------------------------------------------------------------- speech context for emergent dialogue
export function speechContextFrom(a, fc) {
  const tags = [];
  const h = a.hour;
  if (a.precip === 'snow') tags.push(a.windMph > 22 ? 'blowing snow' : 'snow falling');
  else if (a.precip === 'mix') tags.push('wintry mix');
  else if (a.thunder) tags.push('thunderstorm');
  else if (a.precip === 'rain') tags.push(a.precipRate > 0.6 ? 'heavy rain' : 'rain');
  if (a.fog > 0.35) tags.push('fog');
  if (a.front === 'cold') tags.push('cold front passing');
  if (a.front === 'warm') tags.push('warm front coming in');
  if (a.tempF <= 32 && h < a.sunrise + 2 && a.cloud < 0.5 && a.windMph < 8) tags.push('frost');
  if (a.season === 'summer' && a.dewpointF >= 65) tags.push('muggy');
  if (a.season === 'autumn' && a.tempF < 60 && a.tempF > 35 && a.cloud < 0.4) tags.push('crisp');
  if (a.windMph >= 20) tags.push('windy');
  if (a.trend === 'falling' && a.system !== 'high') tags.push('glass falling');
  if (a.trend === 'rising' && a.precip === 'none') tags.push('clearing');
  const when = h < 5 ? 'night' : h < a.sunrise + 1 ? 'early morning' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < a.sunset + 0.5 ? 'evening' : 'night';
  const t = Math.round(a.tempF);
  const feel = t <= 15 ? 'bitter cold' : t <= 32 ? 'freezing' : t <= 45 ? 'cold' : t <= 60 ? 'cool' : t <= 75 ? 'mild' : t <= 85 ? 'warm' : 'hot';
  const next = fc?.[1];
  const bits = ['It is a ' + feel + ' ' + when + ', ' + t + '\u00b0, ' + a.label.toLowerCase()];
  if (a.windMph >= 12) bits.push('with a ' + a.windCompass + ' wind at ' + Math.round(a.windMph) + ' mph');
  if (tags.includes('muggy')) bits.push('and the air is heavy and muggy');
  if (tags.includes('frost')) bits.push('with frost on the ground');
  let text = bits.join(' ') + '.';
  if (a.front === 'cold') text += ' A cold front is pushing through.';
  if (a.front === 'warm') text += ' A warm front is coming in, and the cloud is thickening.';
  if (!a.front && a.trend === 'falling' && next && next.wetHours >= 3) text += ' The glass is falling; ' + next.summary.toLowerCase() + ' tomorrow.';
  return { text, tags, label: a.label, tempF: t, feel, when, wind: a.windCompass + ' ' + Math.round(a.windMph) + ' mph',
    pressure: a.pressureInHg + ' inHg, ' + a.trend, front: a.front,
    forecastTomorrow: next ? next.summary + ', high ' + next.hi + '\u00b0, low ' + next.lo + '\u00b0' : null, season: a.season };
}

// ---------------------------------------------------------------- live controller (browser)
let LIVE = null;

export class NaturalWeather {
  constructor(G, opts = {}) {
    this.G = G;
    this.worldId = opts.worldId ?? [G.seed?.from?.fresh ? 'n' + G.seed.from.seedNo : 'o', G.seed?.you?.name || '', G.seed?.nation?.name || ''].join('|');
    this.seed = opts.seed ?? hashSeed('wx:' + this.worldId);
    this.last = null; this.snowCover = 0; this._lastH = null; this.override = null;
  }
  zone() { return 'humid_continental'; }
  at(day, minute) { return atmosphereAt(this.zone(), day, minute, this.seed); }
  now() { const c = liveClock(); return this.at(c.day, c.minute); }
  forecast(days = 3) { const c = liveClock(); return forecastFrom(this.zone(), c.day, c.minute, this.seed, days); }
  dayKey(day) {
    const count = {};
    for (let h = 6; h <= 20; h += 2) { const k = this.at(day, h * 60).key; count[k] = (count[k] || 0) + 1; }
    let best = 'cloudy', bn = -1;
    for (const k of ['storm', 'snow', 'rain', 'fog', 'cloudy', 'clear']) if ((count[k] || 0) > bn) { bn = count[k] || 0; best = k; }
    return best;
  }
  apply(dt = 0.016) {
    const G = this.G, sky = G.sky; if (!sky) return null;
    // JAP-107: the full weather recalculation runs at most every 0.5 s; snow cover integrates by elapsed game hours, so nothing is lost
    { const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()); if (this.last && this._fullAt != null && t - this._fullAt < 500 && !this.override && sky.atmo) return this.last; this._fullAt = t; }
    const a = this.now(); this.last = a;
    if (sky.season !== a.season) sky.season = a.season;
    if (this.override) return a;   // debug hook G.setWeather only; cleared at the next day change
    const T = sky.atmo || (sky.atmo = {});
    const snowing = a.precip === 'snow' || a.precip === 'mix';
    T.cloud = a.cloud;
    T.rain = a.precip === 'none' ? 0 : snowing ? clamp(0.35 + 0.6 * a.precipRate, 0, 1) : clamp(0.2 + 0.8 * a.precipRate, 0, 1);
    T.wind = clamp(a.windMph / 30, 0.08, 1.3);
    // Aerial perspective as FogExp2: contrast left at distance d is exp(-(density*d)^2), so meteorological visibility
    // (2% contrast) is about 1.978/density. The old floor of 0.0012 gave ~1.6 km visibility, a milky wash from any
    // height. Clear days in the Hudson Valley run 20-40 km: ~0.00006-0.0001. Rain/snow thicken it; fog stays dense.
    T.fog = clamp(0.000055 + 0.00005 * a.cloud + 0.0004 * a.precipRate + 0.016 * a.fog, 0.00005, 0.02);
    T.dim = clamp(0.68 * a.cloud * a.cloud + 0.15 * a.precipRate, 0, 0.72);
    T.snow = snowing ? 1 : 0;
    T.thunder = !!a.thunder;
    sky.wKey = a.key; sky.wTarget = a.key; sky.natLabel = a.label;
    if (!sky._natInit) { sky._natInit = true; Object.assign(sky.w, { cloud: T.cloud, rain: T.rain, wind: T.wind, fog: T.fog, dim: T.dim }); }
    const rad = (a.windDeg + 180) * Math.PI / 180;   // wind blows FROM windDeg; +X east, +Z south
    sky.windDir.set(Math.sin(rad), -Math.cos(rad)).normalize();
    // ground snow cover: builds while it snows, melts when it is above freezing (in game hours)
    const c = liveClock(), H = absHour(c.day, c.minute);
    let dh = this._lastH == null ? 0 : H - this._lastH; this._lastH = H;
    if (!(dh >= 0 && dh < 48)) dh = 0;
    if (a.precip === 'snow') this.snowCover += 0.12 * a.precipRate * dh * 3;
    else if (a.precip === 'mix') this.snowCover += 0.04 * a.precipRate * dh * 3;
    if (a.tempF > 33) this.snowCover -= 0.03 * (a.tempF - 33) * dh;
    this.snowCover = clamp(this.snowCover, 0, 1);
    if (sky.weatherUniforms?.uSnow) sky.weatherUniforms.uSnow.value = this.snowCover;
    return a;
  }
  save() { return { v: 1, s: this.seed >>> 0, c: +this.snowCover.toFixed(3) }; }
  load(saved) {
    if (saved && typeof saved === 'object') {
      if (Number.isFinite(saved.s)) this.seed = saved.s >>> 0;
      if (Number.isFinite(saved.c)) this.snowCover = clamp(saved.c, 0, 1);
    }
    this._lastH = null; this.override = null;
    if (this.G.sky) this.G.sky._natInit = false;
  }
}

export function installNaturalWeather(G, saved = null) {
  const nw = new NaturalWeather(G);
  if (saved?.atmo) nw.load(saved.atmo);
  LIVE = nw; G.naturalWeather = nw;
  G.weatherOn = (day) => nw.dayKey(day);
  G.weather = {
    get now() { return nw.now(); },
    get label() { return nw.now().label; },
    forecast: (d = 3) => nw.forecast(d),
    at: (day, minute) => nw.at(day, minute),
    dayKey: (day) => nw.dayKey(day),
    speech: () => getWeatherSpeechContext(),
    region: getRegionWeather,
    nation: (id, day = null, hour = null) => getNationWeather(id, day, hour, nw.seed),
    nations: (day = null, hour = null) => allNationWeather(day, hour, nw.seed),
    zones: CLIMATE_ZONES, nationClimates: NATION_CLIMATES,
    seed: () => nw.seed,
    natural: true,
  };
  G.getWeatherSpeechContext = getWeatherSpeechContext;
  return nw;
}
export function getWeatherSpeechContext() {
  if (!LIVE) { const c = liveClock(); const a = atmosphereAt('humid_continental', c.day, c.minute, 1); return speechContextFrom(a, forecastFrom('humid_continental', c.day, c.minute, 1)); }
  const c = liveClock(); return speechContextFrom(LIVE.at(c.day, c.minute), LIVE.forecast(3));
}
