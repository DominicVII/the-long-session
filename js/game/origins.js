// Birthplaces and hometowns for everyone in the Republic (JAP-32). Every person, whoever they are and whatever office
// they hold (legislators, senators, the cabinet and staff, townspeople, shopkeepers, athletes, Academy fellows, the press,
// the evening news anchor and panel, envoys, and whoever the player is), has a birthplace and a hometown drawn from the
// real places of the game's map: the twenty states, their towns, Esopus, and the capitals of the six realms.
// Nothing is stored per person: an origin is worked out from the person's name and record every time it is asked for, so
// old saves get it for free and the save does not grow. Only deliberate overrides (G.career.s.origins) are saved.
import { hashStr } from '../util.js';
import { STATE_DEF, CULT_BANK } from './atlasdata.js';

// the towns of each state, as the world's own record names them (people's home towns, the bills' towns, the shops)
export const TOWNS = {
  'Nieuw Oranje': ['Esopus', 'Klein Oranje', 'Kings Bend', 'New Field', 'Loch Reach'],
  'Nieuw Haarlem': ['Groot Middelburg', 'North Hollow'],
  'Vlissingen': ['Zuid Leyden'],
  'Zeeland': ['Nieuw Utrecht', 'Rondout', 'Willemveen', 'Watervliet'],
  'Meriden': ['Goldbury'],
  'Havenport': ['Watervliet', 'Sandford'],
  'Marion': ['Stonebury', 'Greenford'],
  'Coalport': ['Silvervale', 'Fairhill'],
  'Grantham': ['Mount Hollow', 'Old Hoek'],
  'Calder': ['Silverbluff', 'West Ridge', 'Fort Crossing'],
  'Fallowfield': ['Saint Mill'],
  'Blackwater': ['Millparish'],
  'Ordway': ['Millgap', 'Dry Hoek'],
  'Sandhill': ['Riverford', 'Rio Hollow'],
  'Tullamore': ['West Stead', 'Port Haven'],
  'Kestrel': ['Saint Mill'],
  'Pinevale': ['Loch Fen', 'Loch Reach', 'Loch Ridge'],
  'Westrun': ['Clearpoint', 'Pineharbor', 'Fairharbor'],
  'Dunmore': ['Port Bridge', 'Port Kill'],
  'Riverbend': ['Rivercreek', 'Silverford', 'West Reach', 'Sandcenter'],
};
// the six realms beyond the border, by their capitals
export const REALM_CAPS = { Vara: 'the Reach', Holt: 'the Free Marches', Sefet: 'the Horn League', Winterkirk: 'the Pale', Lowbridge: 'the Rift', Culm: 'the Salt Isles' };
const REALM_FLAVOR = {
  'the Reach': { manner: 'plain and patient, a farmer\u2019s cadence', idiom: 'as the Elders say', pride: 'the grain plains of the Reach', landmark: 'the Synod hall in Vara' },
  'the Free Marches': { manner: 'blunt and independent, canton by canton', idiom: 'by the cantons', pride: 'the free cantons of the Marches', landmark: 'the canton moot at Holt' },
  'the Horn League': { manner: 'courtly and quick, a trader\u2019s courtesy', idiom: 'by the strait', pride: 'the strait ports of the Horn League', landmark: 'the harbour of Sefet' },
  'the Pale': { manner: 'spare and formal, few words', idiom: 'up on the plateau', pride: 'the iron plateau of the Pale', landmark: 'the ironworks of Winterkirk' },
  'the Rift': { manner: 'measured, river-slow', idiom: 'as the river goes', pride: 'the river basin of the Rift', landmark: 'the bridge at Lowbridge' },
  'the Salt Isles': { manner: 'salt-dry and wry', idiom: 'by the tide', pride: 'the salt trade', landmark: 'the salt pans of Culm' },
};
// what each state is proud of, beyond what the atlas already records of its culture
const STATE_PRIDE = {
  'Nieuw Oranje': ['the Exchange on the Dam', 'the banks and docks of the capital'], 'Nieuw Haarlem': ['the mills upriver', 'the market towns'],
  'Vlissingen': ['the shipyards', 'the sea walls'], 'Zeeland': ['the polders', 'the dairy country'], 'Meriden': ['the insurance houses', 'the arms works'],
  'Havenport': ['the deepwater harbour', 'the quays'], 'Marion': ['the steel north', 'the tobacco south'], 'Coalport': ['the coal seams', 'the pit villages'],
  'Grantham': ['the university', 'the orchards'], 'Calder': ['the grain elevators', 'the rail junctions'], 'Fallowfield': ['the cornfields', 'the hog farms'],
  'Blackwater': ['the delta', 'the levees'], 'Ordway': ['the cattle ranges', 'the forty-day legislature'], 'Sandhill': ['the gas fields', 'the dry country'],
  'Tullamore': ['the union halls', 'the old foundries'], 'Kestrel': ['the silver mountains', 'the high passes'], 'Pinevale': ['the timber camps', 'the logging rivers'],
  'Westrun': ['the Pacific coast', 'the canneries'], 'Dunmore': ['the fishing fleets', 'the harbour'], 'Riverbend': ['the river crossing', 'the county fairs'],
};
const CULT_PACE = { dutch: -0.03, yankee: 0.03, midlands: 0, prairie: -0.04, delta: -0.07, highplains: -0.05, mountain: -0.02, pacific: 0.02 };

const statesOf = (G) => (G?.seed?.states?.length ? G.seed.states : STATE_DEF);
const defOf = (G, st) => statesOf(G).find((s) => s.n === st) || STATE_DEF.find((s) => s.n === st) || null;
export const isState = (G, st) => !!defOf(G, st);

// every town of a state: the capital town (named for the state), Esopus for Nieuw Oranje, and the record's towns,
// plus any town the living seed gives to people of that state
export function townsOf(G, st) {
  const out = [st];
  for (const t of TOWNS[st] || []) if (!out.includes(t)) out.push(t);
  for (const p of G?.seed?.people || []) if (p.state === st && p.lines?.town && !out.includes(p.lines.town)) out.push(p.lines.town);
  const tn = G?.seed?.town?.name; if (st === 'Nieuw Oranje' && tn && !out.includes(tn)) out.push(tn);
  return out;
}
const townState = (G, town, prefer) => {
  if (!town) return null;
  if (prefer && townsOf(G, prefer).includes(town)) return prefer;
  for (const s of statesOf(G)) if (townsOf(G, s.n).includes(town)) return s.n;
  return null;
};
const place = (town, state, realm = null) => ({ town, state, realm, label: realm ? `${town}, ${realm}` : town === state ? state : `${town}, ${state}` });

// ---------------------------------------------------------------- who is who, from whatever the caller has
function findRecord(G, name) {
  const seed = G?.seed || {}, s = G?.career?.s || {};
  if (!name) return {};
  if (seed.you?.name === name) return { p: seed.you, you: true };
  const sen0 = (seed.senate || []).find((x) => x[2] === name);
  const p = (seed.people || []).find((x) => x.name === name); if (p) return { p, senate: sen0 };
  const st = (seed.staff || []).find((x) => x.name === name); if (st) return { staff: st };
  const sen = (seed.senate || []).find((x) => x[2] === name); if (sen) return { senate: sen };
  // the evening-news studio bodies are spawned with a made-up state for the broadcast; the anchor and panel keep their own origin
  const n = (G?.cast?.list || []).find((x) => x.name === name && !String(x.id ?? '').startsWith('tv:') && !x.tvKey);
  if (s.anchor?.name === name) return { tv: { ...s.anchor, k: 'anchor' }, n };
  const pu0 = (s.pundits || []).find((x) => x.name === name); if (pu0) return { tv: pu0, n };
  if (n) return { n, p: n.p };
  for (const h of seed.town?.hh || []) if ((h.people || []).includes(name) || (h.kid && `${h.kid} ${h.fam}` === name)) return { hh: h };
  for (const t of s.league?.teams || []) for (const pl of t.players || []) if (pl.name === name) return { athlete: t };
  const g = (s.folk?.grown || []).concat(s.folk?.kids || []).find((x) => x.name === name); if (g) return { folk: g };
  return {};
}

// where a person lives now: their own record first (their state and town), then where they work
function homeOf(G, name, R, h) {
  const p = R.p, n = R.n;
  if (R.senate && isState(G, R.senate[0])) { const st = R.senate[0], ts = townsOf(G, st), t = R.p?.lines?.town; return place(t && ts.includes(t) ? t : ts[h % ts.length], st); }
  const realmCap = p?.state && REALM_CAPS[p.state] ? p.state : null;
  if (realmCap && (p.kind === 'envoy' || n?.realm)) return place(realmCap, null, REALM_CAPS[realmCap]);
  let st = p?.state && isState(G, p.state) ? p.state : null;
  if (!st && /^Senator from (.+)$/.test(p?.role || '')) { const m = /^Senator from (.+)$/.exec(p.role)[1]; if (isState(G, m)) st = m; }
  if (!st && n?.former?.state && isState(G, n.former.state)) st = n.former.state;
  if (!st && R.athlete?.st && isState(G, R.athlete.st)) st = R.athlete.st;
  if (!st && R.folk?.state && isState(G, R.folk.state)) st = R.folk.state;
  let town = p?.lines?.town || R.folk?.town || null;
  if (!st && town) st = townState(G, town, null);
  // people of the capital's own town, and those who work in the House without a state of their own
  if (!st) st = 'Nieuw Oranje';
  const ts = townsOf(G, st);
  if (town && !ts.includes(town)) { const other = townState(G, town, st); if (other && other !== st && !p?.state) st = other; }
  if (!town || !townsOf(G, st).includes(town)) {
    const inEsopus = R.hh || n?.wset === 'esopus' || R.staff || (!p?.state && !R.athlete);
    const list = townsOf(G, st);
    town = inEsopus && st === 'Nieuw Oranje' ? (G?.seed?.town?.name || 'Esopus') : list[(h >>> 3) % list.length];
  }
  return place(town, st);
}

// ---------------------------------------------------------------- the origin itself
export function originOf(G, person) {
  const name = typeof person === 'string' ? person : (person?.p?.name || person?.name || '');
  const R = typeof person === 'string' ? findRecord(G, name) : (() => {
    const f = findRecord(G, name);
    if (String(person?.id ?? '').startsWith('tv:') || person?.tvKey) return f;   // studio bodies carry a made-up state
    if (person?.p && !f.p) f.p = person.p; if (person?.realm && !f.n) f.n = person;
    if (person && person !== f.n && (person.wset || person.job || person.fellow || person.realm) && !f.n) f.n = person;
    if (person?.kind && !f.p && typeof person !== 'string' && person.lines) f.p = person;
    if (person?.k && (person.outlet !== undefined || person.fem !== undefined) && !f.p) f.tv = person;
    return f;
  })();
  if (R.p && R.p.state && REALM_CAPS[R.p.state] && person?.realm) R.n = R.n || person;
  const h = hashStr('origin:' + name);
  const ov = G?.career?.s?.origins?.[name] || null;
  const home = ov?.home && validPlace(G, ov.home) ? place(ov.home.town, ov.home.state, ov.home.realm || null) : homeOf(G, name, R, h);
  let birth;
  if (ov?.birth && validPlace(G, ov.birth)) birth = place(ov.birth.town, ov.birth.state, ov.birth.realm || null);
  else if (home.realm) {
    // born in their realm's capital or, sometimes, come across from a neighbouring realm
    const caps = Object.keys(REALM_CAPS), k = (h >>> 5) % 10;
    const cap = k < 8 ? home.town : caps[(h >>> 9) % caps.length];
    birth = place(cap, null, REALM_CAPS[cap]);
  } else {
    const k = (h >>> 5) % 100, states = statesOf(G).map((s) => s.n), caps = Object.keys(REALM_CAPS);
    if (k < 55) birth = place(home.town, home.state);                                   // born and still at home
    else if (k < 82) { const ts = townsOf(G, home.state).filter((t) => t !== home.town); const t = ts.length ? ts[(h >>> 12) % ts.length] : home.town; birth = place(t, home.state); }
    else if (k < 97) { const others = states.filter((s) => s !== home.state); const st = others[(h >>> 12) % others.length]; const ts = townsOf(G, st); birth = place(ts[(h >>> 17) % ts.length], st); }
    else { const cap = caps[(h >>> 12) % caps.length]; birth = place(cap, null, REALM_CAPS[cap]); }   // born abroad
  }
  const flavor = flavorOf(G, birth, home);
  const migrated = birth.label !== home.label;
  const o = { name, birth, home, migrated, flavor };
  o.line = migrated ? `Born in ${birth.label}; lives in ${home.label}` : `Born and raised in ${home.label}`;
  o.bio = bioOf(G, o, R);
  return o;
}
function validPlace(G, x) { if (!x || !x.town) return false; if (x.realm) return REALM_CAPS[x.town] === x.realm; return isState(G, x.state) && townsOf(G, x.state).includes(x.town); }

export function flavorOf(G, birth, home) {
  if (birth.realm) { const f = REALM_FLAVOR[birth.realm]; return { cult: 'abroad', region: birth.realm, manner: f.manner, idiom: f.idiom, pride: f.pride, landmark: f.landmark, pace: -0.01, pitch: 0 }; }
  const d = defOf(G, birth.state) || { cult: 'midlands' }, c = CULT_BANK[d.cult] || CULT_BANK.midlands, i = hashStr('flav:' + birth.label);
  const pride = STATE_PRIDE[birth.state] || c.ind;
  return { cult: d.cult, region: birth.state, manner: `${d.cult === 'dutch' ? 'measured' : d.cult === 'delta' ? 'slow and warm' : d.cult === 'yankee' ? 'dry and spare' : d.cult === 'highplains' ? 'plain-spoken' : 'easy'}`,
    idiom: c.phrase[i % c.phrase.length], custom: c.custom[(i >>> 4) % c.custom.length], food: c.food[(i >>> 8) % c.food.length],
    pride: pride[(i >>> 12) % pride.length], landmark: c.inst[(i >>> 16) % c.inst.length], note: d.note || '', pace: CULT_PACE[d.cult] || 0, pitch: 0 };
}

function bioOf(G, o, R) {
  const f = o.flavor, b = o.birth, hm = o.home, i = hashStr('bio:' + o.name);
  const who = R.tv ? (R.tv.k === 'anchor' ? 'The anchor' : 'The commentator') : null;
  const grew = ['grew up', 'was brought up', 'spent their childhood'][i % 3];
  const among = f.pride ? ` among ${f.pride}` : '';
  const start = o.migrated ? `Born in ${b.label}, ${grew}${among}` : `Born and raised in ${hm.label}${among}`;
  const moved = o.migrated ? `; later made a home in ${hm.label}` : '';
  const kept = f.custom ? ` and remembers ${f.custom}` : '';
  const colour = `; still says "${f.idiom}"${kept}`;
  const air = who ? `. ${who} still carries ${b.realm ? b.realm : b.state} in the voice on air` : '';
  return `${start}${moved}${colour}${air}.`;
}

// what a person says when asked where they are from
export function originAnswer(G, person) {
  const o = originOf(G, person), f = o.flavor, A = G?.address || 'sir';
  const r = hashStr('ans:' + o.name) % 3;
  if (!o.migrated) return [
    `${f.idiom.charAt(0).toUpperCase() + f.idiom.slice(1)}, ${A}: born and raised in ${o.home.label}. ${cap(f.pride)} is home to me, and ${f.custom} is how we kept the year.`,
    `${o.home.label}, born and bred. You can hear it, I expect. We grew up on ${f.food}, and nobody from there ever really leaves.`,
    `From ${o.home.label}, ${A}, and proud of it. ${cap(f.landmark)} and ${f.pride}: that is where I learned how the world works.`,
  ][r];
  return [
    `I was born in ${o.birth.label}, ${A}, though I live in ${o.home.label} now. ${cap(f.idiom)}, as we said back home: ${f.pride} is still in me.`,
    `${o.birth.label}, originally. I came to ${o.home.label} later. I still think of ${f.custom}, and I still say "${f.idiom}" when I am tired.`,
    `Born in ${o.birth.label}; ${o.home.label} is home now. You take ${f.pride} with you wherever you go.`,
  ][r];
}
const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

// the rows for a profile card
export function originRows(G, person) {
  try { const o = originOf(G, person); return [['Born', o.birth.label], ['Hometown', o.home.label], ['Roots', o.bio]]; } catch (e) { return []; }
}
// a line for a persona or prompt: where they are from and how that sounds
export function originPrompt(G, person) {
  try { const o = originOf(G, person), f = o.flavor; return `Where you are from: ${o.line}. ${o.bio} Your speech carries it: ${f.manner}, and you sometimes say "${f.idiom}". When you speak of home you mean ${o.birth.label}.`; } catch (e) { return ''; }
}
// a short lower-third caption for the evening news
export function originCaption(G, person) { try { const o = originOf(G, person); return o.migrated ? `b. ${o.birth.label} \u00b7 now ${o.home.label}` : `${o.home.label}`; } catch (e) { return ''; } }
// how the accent colours the spoken voice: pace by the culture of the birthplace
export function accentOf(G, person) { try { const f = originOf(G, person).flavor; return { pace: f.pace || 0, pitch: f.pitch || 0 }; } catch (e) { return { pace: 0, pitch: 0 }; } }

// every person the world knows by name, for checking and for a directory
export function everyone(G) {
  const seed = G?.seed || {}, s = G?.career?.s || {}, out = new Map();
  const add = (name, group) => { if (name && !out.has(name)) out.set(name, group); };
  add(seed.you?.name, 'player');
  for (const p of seed.people || []) add(p.name, p.kind === 'member' ? 'legislator' : p.kind === 'press' ? 'press' : p.kind === 'envoy' ? 'envoy' : /Senator/.test(p.role || '') ? 'senator' : 'record');
  for (const st of seed.staff || []) add(st.name, 'staff');
  for (const x of seed.senate || []) add(x[2], 'senator');
  for (const h of seed.town?.hh || []) { for (const nm of h.people || []) add(nm, 'town'); if (h.kid) add(`${h.kid} ${h.fam}`, 'town'); }
  for (const n of G?.cast?.list || []) add(n.name, n.fellow ? 'fellow' : n.job ? 'town' : 'cast');
  add(s.anchor?.name, 'anchor'); for (const p of s.pundits || []) add(p.name, 'panel');
  for (const t of s.league?.teams || []) for (const pl of t.players || []) add(pl.name, 'athlete');
  for (const sh of seed.market?.shops || []) add(sh.owner, 'shopkeeper');
  return [...out].map(([name, group]) => ({ name, group }));
}
export function startOrigins(G) { G.origins = { originOf, originAnswer, originRows, originPrompt, originCaption, accentOf, everyone, townsOf }; }
