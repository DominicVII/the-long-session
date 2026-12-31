// Generational Dynasty & Family Tree Engine ("One Nation, Under, ME.")
// -----------------------------------------------------------------------------
// Procedurally builds 3-5 generation family trees, houses/dynasties (with
// founders, original heraldic crests, mottos, prestige & renown), heritable
// traits (personality, talents, health, looks), claims, feuds, alliances, and
// succession lines for the entire population.
//
// Save design: historical ancestors are deterministic from (worldSeed, personId).
// Only play-time mutations & deltas are persisted in G.career.s.gen, keeping
// save size compact while supporting full save/reload roundtrips and clean
// migration of older saves.
//
// Stable public read APIs (consumed by Neptune, Grande Inquisitore, MARS):
//   - familyOf(G, id)
//   - relationshipOf(G, a, b)
//   - ancestors(G, id, depth)
//   - heritableTraits(G, id)
//   - dynastyOf(G, id)
//   - successionLine(G, id)
//   - verifyGenealogy(G)

import { rng, clamp, bus } from '../util.js';
import { sexOfName } from './names.js';

const YEAR = 365;
const GEN_VERSION = 1;

// Canon figures never altered by procedural genealogy
const CANON_NAMES = new Set([
  'Anneliese Visscher',
  'Ioan Merrick',
  'The First Consul',
  'First Consul',
]);

// Regional & cultural naming pools (consistent within a family line — no random swaps)
const CULTURES = {
  dutch_river: {
    label: 'Nieuw Oranje / River Dutch',
    m: ['Hendrik', 'Willem', 'Pieter', 'Jan', 'Cornelis', 'Dirk', 'Bram', 'Klaas', 'Maarten', 'Joris', 'Teunis', 'Gerrit', 'Arie', 'Sander', 'Bastiaan', 'Roeland'],
    f: ['Anneliese', 'Hendrika', 'Johanna', 'Willemina', 'Katrijn', 'Marit', 'Geertruida', 'Elsje', 'Liesbeth', 'Machteld', 'Neeltje', 'Aaltje', 'Bregje', 'Trijntje', 'Sanne', 'Clara'],
    surnames: ['Visscher', 'Vermeer', 'De Vries', 'Van Dijk', 'Bakker', 'Jansen', 'Koster', 'Mulder', 'Smit', 'De Boer', 'Van Berg', 'Ruyter', 'Brouwer', 'Dekker', 'Schuyler', 'Rensselaer'],
    mottos: ['By Dike and Star', 'Steady Against the Tide', 'What the River Gives, We Keep', 'Iron Will, Quiet Waters', 'In Honest Measure', 'Stand Fast on the Bank'],
  },
  anglo_civic: {
    label: 'Republic Heartlands',
    m: ['Thomas', 'Arthur', 'Edward', 'Samuel', 'Henry', 'James', 'William', 'George', 'Charles', 'Robert', 'Joseph', 'Nathaniel', 'Benjamin', 'Daniel', 'Frederick', 'Oliver'],
    f: ['Eleanor', 'Margaret', 'Catherine', 'Elizabeth', 'Charlotte', 'Abigail', 'Hannah', 'Martha', 'Lydia', 'Beatrice', 'Evelyn', 'Harriet', 'Sarah', 'Rebecca', 'Florence', 'Grace'],
    surnames: ['Taylor', 'Merrick', 'Whitaker', 'Aldridge', 'Caldwell', 'Hawthorne', 'Mercer', 'Prescott', 'Sterling', 'Bramwell', 'Harrington', 'Langley', 'Ashford', 'Kensington', 'Thornton', 'Winslow'],
    mottos: ['Law Before Fortune', 'By Deed and Name', 'Unbroken Through the Years', 'Truth Outlasts the Storm', 'First in Duty', 'Steadfast and True'],
  },
  franco_march: {
    label: 'Southern Marches',
    m: ['Henri', 'Louis', 'Jacques', 'Etienne', 'Marcel', 'Gaspard', 'Laurent', 'Olivier', 'Antoine', 'Baptiste', 'Rene', 'Camille', 'Bastien', 'Armand', 'Luc', 'Victor'],
    f: ['Marguerite', 'Celeste', 'Genevieve', 'Claire', 'Helene', 'Colette', 'Amelie', 'Delphine', 'Sabine', 'Valerie', 'Odette', 'Pauline', 'Simone', 'Adele', 'Estelle', 'Rosalie'],
    surnames: ['Beaumont', 'Delacroix', 'Marchand', 'Vasseur', 'Moreau', 'Lefevre', 'Rousseau', 'Fontaine', 'Chevalier', 'Gauthier', 'Lemaire', 'Perrin', 'Clement', 'Girard', 'Bouchard', 'Valois'],
    mottos: ['Honor Above Gold', 'Light After the Watch', 'Ever Forward', 'By Sword and Quill', 'Faithful to the Crown of Law', 'No Step Backward'],
  },
  nordic_coast: {
    label: 'Northern Reach',
    m: ['Erik', 'Soren', 'Henrik', 'Magnus', 'Anders', 'Nils', 'Oskar', 'Torsten', 'Leif', 'Gunnar', 'Halvor', 'Ivar', 'Kasper', 'Rasmus', 'Ulrik', 'Viggo'],
    f: ['Astrid', 'Freja', 'Ingrid', 'Sigrid', 'Linnea', 'Maren', 'Kirsten', 'Solveig', 'Dagmar', 'Hilda', 'Karin', 'Signe', 'Tove', 'Ulrika', 'Bodil', 'Ragnhild'],
    surnames: ['Lindqvist', 'Sorensen', 'Bergstrom', 'Holm', 'Nystrom', 'Engstrom', 'Sandberg', 'Ekholm', 'Vestergaard', 'Dahl', 'Krog', 'Ahlstrom', 'Bjerke', 'Solberg', 'Hagen', 'Strand'],
    mottos: ['Cold Sea, Warm Hearth', 'Hold the North', 'Oath Kept in Winter', 'Through Ice and Gale', 'Roots Deep in Stone', 'True as the Compass'],
  },
  alpine_guild: {
    label: 'Highland Guilds',
    m: ['Friedrich', 'Konrad', 'Wilhelm', 'Otto', 'Heinrich', 'Karl', 'Lukas', 'Albrecht', 'Dietrich', 'Ernst', 'Georg', 'Hermann', 'Jakob', 'Ludwig', 'Matthias', 'Rudolf'],
    f: ['Klara', 'Greta', 'Helga', 'Liselotte', 'Frieda', 'Anneliese', 'Hedwig', 'Irmgard', 'Johanna', 'Katharina', 'Lotte', 'Magdalena', 'Mathilde', 'Renate', 'Sabina', 'Waltraud'],
    surnames: ['Richter', 'Bauer', 'Keller', 'Weber', 'Wagner', 'Fischer', 'Hoffmann', 'Schreiber', 'Zimmermann', 'Krueger', 'Hartmann', 'Lehmann', 'Krause', 'Vogel', 'Stein', 'Baumann'],
    mottos: ['Work Builds the Mountain', 'Order, Craft, Endurance', 'Steel Tempered by Fire', 'Every Stone in Place', 'Strength in Counsel', 'Measured and Firm'],
  },
  iberian_bay: {
    label: 'Sunward Coast',
    m: ['Mateo', 'Alonso', 'Diego', 'Rodrigo', 'Fernando', 'Carlos', 'Rafael', 'Esteban', 'Tomas', 'Javier', 'Ignacio', 'Lorenzo', 'Martin', 'Nicolas', 'Pedro', 'Sebastien'],
    f: ['Isabel', 'Lucia', 'Elena', 'Beatriz', 'Catalina', 'Ines', 'Carmen', 'Dolores', 'Leonor', 'Marina', 'Paloma', 'Pilar', 'Sofia', 'Teresa', 'Valeria', 'Ximena'],
    surnames: ['Navarro', 'Castillo', 'Mendoza', 'Vargas', 'Salazar', 'Herrera', 'Delgado', 'Morales', 'Guerrero', 'Romero', 'Serrano', 'Ortega', 'Aguilar', 'Cortez', 'Medina', 'Ibarra'],
    mottos: ['Sun on the Banner', 'Courage Never Sleeps', 'From Sea to Sierra', 'Word as Bond', 'Noble in Trial', 'Victory to the Patient'],
  },
};

const CULTURE_KEYS = Object.keys(CULTURES);

const CAUSES_OF_DEATH = [
  'old age',
  'winter fever',
  'heart failure',
  'consumption',
  'a sudden stroke',
  'river flood fever',
  'an accident at work',
  'pneumonia',
  'campaign wounds',
  'a gale at sea',
  'a long illness',
];

const OCCUPATIONS = [
  'merchant', 'shipwright', 'magistrate', 'miller', 'printer', 'physician',
  'schoolmaster', 'solicitor', 'surveyor', 'master mason', 'banker', 'captain',
  'draper', 'ironmonger', 'architect', 'clerk of court', 'apothecarist',
  'vineyard keeper', 'harbormaster', 'legislator', 'officer', 'bookseller',
];

const CREST_SHAPES = ['heater', 'kite', 'round', 'diamond'];
const CREST_DIVISIONS = ['solid', 'perPale', 'perFess', 'quarterly', 'chevron', 'saltire'];
const CREST_PALETTE = [
  '#7a1220', '#183659', '#1f4d36', '#4b2354', '#232830', '#8c5319', '#1d4d5c', '#5e1f2d',
];
const CREST_METALS = ['#e2c06b', '#ece7da', '#d4af37', '#cbd5e1'];
const CREST_CHARGES = ['star', 'lion', 'anchor', 'crown', 'tower', 'eagle', 'wheat', 'scales', 'sword', 'sun'];
const CONGENITAL = ['robust', 'quick', 'keen_eye', 'frail', 'melancholic'];

// ------------------------------------------------------------------ helpers
export const yearOfDay = (G, day = G?.career?.s?.day ?? 1) =>
  (G?.seed?.clock?.year0 || 1812) + Math.floor((Math.max(1, day) - 1) / YEAR);

export function surnameOf(name) {
  const s = String(name || '').trim().replace(/\s*\([^)]*\)\s*/g, '').trim();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Unknown';
  const prev = parts[parts.length - 2];
  if (/^(de|van|von|la|le|du|del|da|di)$/i.test(prev) && parts.length >= 2) {
    return prev + ' ' + parts[parts.length - 1];
  }
  return parts[parts.length - 1];
}

export function givenNameOf(name) {
  const s = String(name || '').trim();
  const parts = s.split(/\s+/).filter(Boolean);
  return parts[0] || s || 'Citizen';
}

export function isFormerSpouseText(text) {
  if (!text) return false;
  return /\((?:former|divorced|ex|late|deceased)\)|\b(?:former|divorced|ex-spouse)\b/i.test(String(text));
}

export function parseSpouseName(text) {
  if (!text) return null;
  const raw = String(text).trim();
  if (!raw || /^(none|unmarried|single|divorced)$/i.test(raw)) return null;
  return raw.split(',')[0].replace(/\s*\([^)]*\)\s*/g, '').trim() || null;
}

export function isDominicName(name) {
  return /\bdominic\b/i.test(String(name || ''));
}

export function inferFem(record, fallbackName = '') {
  if (record) {
    if (record.fem === 0 || record.fem === 1) return record.fem;
    if (Array.isArray(record.look) && (record.look[6] === 0 || record.look[6] === 1)) return record.look[6];
    if (record.sex === 'f' || record.sex === 'female') return 1;
    if (record.sex === 'm' || record.sex === 'male') return 0;
  }
  const nm = record?.name || fallbackName || '';
  if (isDominicName(nm)) return 0;
  const sx = sexOfName(givenNameOf(nm));
  if (sx === 0 || sx === 1) return sx;
  return rng('sex:' + nm)() < 0.5 ? 1 : 0;
}

function hashStr(s) {
  let h = 2166136261;
  for (const ch of String(s || '')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function pick(arr, r) {
  return arr[Math.floor(r() * arr.length) % arr.length];
}

export function cultureFor(stateOrTown, surname) {
  const s = String(stateOrTown || '').toLowerCase();
  const ln = String(surname || '').toLowerCase();
  if (/oranje|esopus|dijk|vries|visscher|vermeer|schuyler|rensselaer|brouwer|mulder|koster|bakker/.test(s + ' ' + ln)) return 'dutch_river';
  if (/march|valois|beaumont|fontaine|moreau|rousseau|chevalier|delacroix|gauthier|marchand/.test(s + ' ' + ln)) return 'franco_march';
  if (/reach|north|nord|fjord|lind|soren|berg|holm|dahl|strand|hagen|nystrom/.test(s + ' ' + ln)) return 'nordic_coast';
  if (/highland|alpine|stein|richter|keller|weber|wagner|fischer|bauer|krueger|hoffmann/.test(s + ' ' + ln)) return 'alpine_guild';
  if (/sun|bay|sierra|navarro|castillo|mendoza|vargas|salazar|herrera|morales|romero|ortega|cortez/.test(s + ' ' + ln)) return 'iberian_bay';
  if (/mercer|taylor|merrick|whitaker|aldridge|caldwell|prescott|sterling|hawthorne|harrington|langley|ashford/.test(ln)) return 'anglo_civic';
  const idx = hashStr(s || ln || 'republic') % CULTURE_KEYS.length;
  return CULTURE_KEYS[idx];
}

export function playerId(G) {
  return 'player:you';
}

function makeCrest(dynKey) {
  const r = rng('crest:' + dynKey);
  return {
    shape: pick(CREST_SHAPES, r),
    division: pick(CREST_DIVISIONS, r),
    primary: pick(CREST_PALETTE, r),
    secondary: pick(CREST_METALS, r),
    charge: pick(CREST_CHARGES, r),
    chargeColor: r() < 0.7 ? pick(CREST_METALS, r) : '#f8f5ec',
  };
}

function makeBaseTraits(seedKey, parentA = null, parentB = null) {
  const r = rng('traits:' + seedKey);
  const blend = (cat, k, spread = 18) => {
    if (parentA && parentB && parentA[cat] && parentB[cat]) {
      const avg = (parentA[cat][k] + parentB[cat][k]) * 0.5;
      return clamp(Math.round(avg + (r() - 0.5) * 2 * spread), 5, 98);
    }
    if (parentA && parentA[cat]) {
      return clamp(Math.round(parentA[cat][k] + (r() - 0.5) * 2 * (spread + 6)), 5, 98);
    }
    return clamp(Math.round(25 + r() * 58), 5, 98);
  };
  const personality = {
    warmth: blend('personality', 'warmth'),
    ambition: blend('personality', 'ambition'),
    courage: blend('personality', 'courage'),
    wit: blend('personality', 'wit'),
    discipline: blend('personality', 'discipline'),
    empathy: blend('personality', 'empathy'),
  };
  const talents = {
    statecraft: blend('talents', 'statecraft', 16),
    martial: blend('talents', 'martial', 16),
    stewardship: blend('talents', 'stewardship', 16),
    scholarship: blend('talents', 'scholarship', 16),
    charisma: blend('talents', 'charisma', 16),
    craft: blend('talents', 'craft', 16),
  };
  const health = {
    vigor: blend('health', 'vigor', 14),
    constitution: blend('health', 'constitution', 14),
    longevity: blend('health', 'longevity', 14),
  };
  const congenital = [];
  const pCong = new Set([...(parentA?.congenital || []), ...(parentB?.congenital || [])]);
  for (const ct of CONGENITAL) {
    if (pCong.has(ct)) {
      if (r() < 0.35) congenital.push(ct);
    } else if (congenital.length === 0 && r() < 0.025) {
      congenital.push(ct);
    }
  }
  const blendF = (k, lo, hi, sp) => {
    const a = parentA?.looks?.[k], b = parentB?.looks?.[k];
    if (typeof a === 'number' && typeof b === 'number') {
      return Math.round(clamp((a + b) * 0.5 + (r() - 0.5) * 2 * sp, lo, hi) * 1000) / 1000;
    }
    return Math.round((lo + r() * (hi - lo)) * 1000) / 1000;
  };
  const looks = {
    skin: parentA?.looks?.skin && parentB?.looks?.skin ? (r() < 0.5 ? parentA.looks.skin : parentB.looks.skin) : pick([0xe6c3a5, 0xd8ae8c, 0xc6936f, 0xab7552, 0x8a5738, 0xf0d5be], r),
    hair: parentA?.looks?.hair && parentB?.looks?.hair ? (r() < 0.5 ? parentA.looks.hair : parentB.looks.hair) : pick([0x241c18, 0x4a3425, 0x6b472b, 0x8c6239, 0xb8925a, 0x5c2c1d], r),
    eye: parentA?.looks?.eye && parentB?.looks?.eye ? (r() < 0.5 ? parentA.looks.eye : parentB.looks.eye) : pick([0x3b2a1e, 0x2f4f6f, 0x3b5e3c, 0x5c4b32, 0x4a5568], r),
    height: blendF('height', 1.56, 1.94, 0.05),
    build: blendF('build', 0.85, 1.18, 0.06),
    faceW: blendF('faceW', 0.88, 1.14, 0.05),
    jawW: blendF('jawW', 0.86, 1.14, 0.05),
    browH: blendF('browH', 0.88, 1.14, 0.05),
    noseL: blendF('noseL', 0.88, 1.15, 0.05),
    lipF: blendF('lipF', 0.86, 1.16, 0.05),
    cheek: blendF('cheek', 0.86, 1.15, 0.05),
  };
  const voice = {
    pitch: blendF('pitch', 0.78, 1.24, 0.06),
    rate: blendF('rate', 0.86, 1.16, 0.05),
    warmth: blendF('warmth', 0.25, 0.95, 0.09),
    timbre: blendF('timbre', 0.15, 0.95, 0.10),
    cadence: blendF('cadence', 0.20, 0.90, 0.09),
  };
  return { personality, talents, health, congenital, looks, voice, upbringing: null };
}

// ------------------------------------------------------------------ save store (compact deltas)
export function genStore(G) {
  const s = G?.career?.s;
  if (!s) return null;
  if (!s.gen || s.gen.v !== GEN_VERSION) {
    s.gen = {
      v: GEN_VERSION,
      seed: G.seed?.from?.seedNo ?? hashStr(G.seed?.nation?.name || 'republic'),
      lastDay: s.day || 1,
      d: {
        ppl: {},
        dyn: {},
        claims: [],
        feuds: [],
        alliances: [],
        chronicle: [],
      },
    };
  }
  s.gen.d ||= {};
  s.gen.d.ppl ||= {};
  s.gen.d.dyn ||= {};
  s.gen.d.claims ||= [];
  s.gen.d.feuds ||= [];
  s.gen.d.alliances ||= [];
  s.gen.d.chronicle ||= [];
  return s.gen;
}

// ------------------------------------------------------------------ deterministic world tree builder
function makePerson(opts) {
  return {
    id: String(opts.id),
    name: String(opts.name),
    fem: opts.fem ? 1 : 0,
    born: opts.born,
    died: opts.died ?? null,
    causeOfDeath: opts.causeOfDeath ?? null,
    father: opts.father ? String(opts.father) : null,
    mother: opts.mother ? String(opts.mother) : null,
    spouse: opts.spouse ? String(opts.spouse) : null,
    exSpouses: Array.isArray(opts.exSpouses) ? opts.exSpouses.map(String) : [],
    children: Array.isArray(opts.children) ? opts.children.map(String) : [],
    dynastyId: opts.dynastyId || null,
    culture: opts.culture || 'anglo_civic',
    surnameReason: opts.surnameReason || null,
    occupation: opts.occupation || 'citizen',
    wealth: opts.wealth ?? 120,
    home: opts.home || 'Esopus',
    state: opts.state || 'Nieuw Oranje',
    generation: opts.generation ?? 0,
    canon: !!opts.canon,
    traits: opts.traits || null,
    upbringing: opts.upbringing || null,
    schoolTrack: opts.schoolTrack || null,
    milestones: opts.milestones || [],
  };
}

function linkParentChild(ppl, parentId, childId) {
  const p = ppl.get(String(parentId));
  const c = ppl.get(String(childId));
  if (!p || !c || p.id === c.id) return;
  if (p.fem === 0 && !c.father) c.father = p.id;
  else if (p.fem === 1 && !c.mother) c.mother = p.id;
  if ((c.father === p.id || c.mother === p.id) && !p.children.includes(c.id)) p.children.push(c.id);
}

function buildWorldGenealogy(G) {
  const store = genStore(G);
  const curDay = G?.career?.s?.day || 1;
  const curYear = yearOfDay(G, curDay);
  const worldSeed = store?.seed ?? 42;
  const ppl = new Map();
  const byName = new Map();
  const dynasties = new Map();

  const addP = (rec) => {
    ppl.set(rec.id, rec);
    if (!byName.has(rec.name.toLowerCase())) byName.set(rec.name.toLowerCase(), rec.id);
    return rec;
  };

  const ensureDynasty = (surname, state, cultureKey, founderHintYear, founderId = null) => {
    const clean = surnameOf(surname);
    const dynId = 'dyn:' + clean.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (dynasties.has(dynId)) return dynasties.get(dynId);
    const cult = CULTURES[cultureKey] || CULTURES.anglo_civic;
    const r = rng('dyn:' + worldSeed + ':' + dynId);
    const dyn = {
      id: dynId,
      name: 'House of ' + clean,
      surname: clean,
      founderId: founderId || null,
      foundedYear: founderHintYear || (curYear - 105 - Math.floor(r() * 45)),
      motto: pick(cult.mottos, r),
      crest: makeCrest(worldSeed + ':' + dynId),
      prestige: Math.round(40 + r() * 140),
      renown: Math.round(25 + r() * 90),
      headId: null,
      state: state || 'Nieuw Oranje',
      culture: cultureKey,
      members: [],
    };
    dynasties.set(dynId, dyn);
    return dyn;
  };

  // 1. Player record
  const you = G.seed?.you || { name: 'Citizen' };
  const youName = you.name || 'Citizen';
  const youFem = inferFem(you, youName);
  const youAge = Number.isFinite(you.kin?.age) && you.kin.age >= 18 && you.kin.age < 105 ? you.kin.age : 34;
  const youBorn = curYear - youAge;
  const youSurname = surnameOf(youName);
  const youState = you.state || G.career?.s?.officeState || 'Nieuw Oranje';
  const youCulture = cultureFor(youState, youSurname);
  const youDyn = ensureDynasty(youSurname, youState, youCulture, youBorn - 95);
  const youRec = addP(makePerson({
    id: playerId(G),
    name: youName,
    fem: youFem,
    born: youBorn,
    dynastyId: youDyn.id,
    culture: youCulture,
    occupation: G.career?.s?.office || you.role || 'Representative',
    wealth: Math.round(G.career?.s?.cash ?? 450),
    home: 'Canal House, Esopus',
    state: youState,
    generation: 3,
    traits: makeBaseTraits('player:' + worldSeed + ':' + youName),
  }));

  // Handle starting ex-spouse cleanly (fixes MARS audit Family 1 bug!)
  const rawYouSpouse = you.kin?.spouse;
  if (rawYouSpouse) {
    const spName = parseSpouseName(rawYouSpouse);
    const former = isFormerSpouseText(rawYouSpouse) || String(you.family?.marital || '').toLowerCase() === 'divorced';
    if (spName) {
      let spFem = inferFem(null, spName);
      if (isDominicName(youName) && spFem === 0) spFem = 1;
      const spId = 'ex:' + hashStr(spName);
      const spDyn = ensureDynasty(surnameOf(spName), youState, cultureFor(youState, surnameOf(spName)), youBorn - 85);
      addP(makePerson({
        id: spId,
        name: spName,
        fem: spFem,
        born: youBorn + 1,
        dynastyId: spDyn.id,
        culture: spDyn.culture,
        surnameReason: surnameOf(spName) === youSurname ? 'marriage' : null,
        occupation: /soldier/i.test(rawYouSpouse) ? 'soldier' : 'citizen',
        home: 'Esopus',
        state: youState,
        generation: 3,
        exSpouses: former ? [youRec.id] : [],
        spouse: former ? null : youRec.id,
        traits: makeBaseTraits('exsp:' + worldSeed + ':' + spName),
      }));
      if (former) {
        if (!youRec.exSpouses.includes(spId)) youRec.exSpouses.push(spId);
      } else {
        youRec.spouse = spId;
      }
    }
  }

  // 2. Seed people (Congress, Senate, Press, Staff, etc.)
  for (const p of (G.seed?.people || [])) {
    if (!p?.name || p.name === youName) continue;
    const id = p.id != null ? String(p.id) : ('p:' + p.name);
    if (ppl.has(id)) continue;
    const fem = inferFem(p, p.name);
    const age = Number.isFinite(p.kin?.age) && p.kin.age >= 18 && p.kin.age < 105 ? Math.round(p.kin.age) : (26 + (hashStr(p.name) % 34));
    const born = curYear - age;
    const sn = surnameOf(p.name);
    const st = p.state || 'Nieuw Oranje';
    const cult = cultureFor(st, sn);
    const dyn = ensureDynasty(sn, st, cult, born - 90);
    const rec = addP(makePerson({
      id,
      name: p.name,
      fem,
      born,
      dynastyId: dyn.id,
      culture: cult,
      occupation: p.role || (p.kind === 'member' ? 'Member of Congress' : 'public official'),
      wealth: Math.round(200 + (hashStr('w:' + p.name) % 1800)),
      home: p.lines?.town || st,
      state: st,
      generation: 3,
      canon: CANON_NAMES.has(p.name),
      traits: makeBaseTraits('p:' + worldSeed + ':' + id),
    }));
    if (p.kin?.spouse && !isFormerSpouseText(p.kin.spouse)) {
      const spName = parseSpouseName(p.kin.spouse);
      if (spName && spName !== youName) {
        const spFem = fem === 0 ? 1 : 0;
        const spId = 'sp:' + id;
        const spFull = spName.includes(' ') ? spName : (spName + ' ' + sn);
        const spSn = surnameOf(spFull);
        const spDyn = spSn === sn ? dyn : ensureDynasty(spSn, st, cultureFor(st, spSn), born - 90);
        const spRec = addP(makePerson({
          id: spId,
          name: spFull,
          fem: spFem,
          born: born + (fem ? -2 : 2),
          spouse: id,
          dynastyId: spDyn.id,
          culture: spDyn.culture,
          surnameReason: spSn === sn ? 'marriage' : null,
          occupation: 'homemaker',
          home: rec.home,
          state: st,
          generation: 3,
          traits: makeBaseTraits('sp:' + worldSeed + ':' + spId),
        }));
        rec.spouse = spRec.id;
      }
    }
  }

  // 3. Citizens register (G.seed.npcs)
  for (const c of (G.seed?.npcs || [])) {
    if (!c?.name || c.name === youName) continue;
    const id = String(c.id ?? ('n:' + c.name));
    if (ppl.has(id)) continue;
    const existingByName = byName.get(c.name.toLowerCase());
    if (existingByName && !id.startsWith('kid:')) continue;
    const fem = inferFem(c, c.name);
    const age = Number.isFinite(c.age) && c.age >= 0 && c.age < 105 ? Math.round(c.age) : (22 + (hashStr(c.name) % 42));
    const born = curYear - age;
    const sn = surnameOf(c.name);
    const st = c.st || 'Nieuw Oranje';
    const cult = cultureFor(st, sn);
    const dyn = ensureDynasty(sn, st, cult, born - 90);
    addP(makePerson({
      id,
      name: c.name,
      fem,
      born,
      died: c.dead ? curYear : null,
      causeOfDeath: c.dead ? 'natural causes' : null,
      dynastyId: dyn.id,
      culture: cult,
      occupation: c.stage === 'child' ? (age < 5 ? 'toddler' : 'schoolchild') : (c.job?.trade || c.role || 'citizen'),
      wealth: Math.round(c.money ?? (80 + (hashStr('cw:' + id) % 420))),
      home: c.home?.addr || c.home?.town || 'Esopus',
      state: st,
      generation: c.stage === 'child' ? 4 : 3,
      canon: CANON_NAMES.has(c.name),
      traits: makeBaseTraits('c:' + worldSeed + ':' + id),
    }));
  }

  // Link any existing parent/spouse links from G.seed.npcs
  for (const c of (G.seed?.npcs || [])) {
    if (!c?.id) continue;
    const rec = ppl.get(String(c.id));
    if (!rec) continue;
    for (const pid of (c.family?.parents || [])) {
      const pRec = ppl.get(String(pid));
      if (pRec && pRec.born <= rec.born - 16) {
        linkParentChild(ppl, pRec.id, rec.id);
        if (surnameOf(rec.name) !== surnameOf(pRec.name) && !rec.surnameReason) {
          rec.surnameReason = 'seed_canon';
        }
      }
    }
    if (c.family?.spouse) {
      const sRec = ppl.get(String(c.family.spouse));
      if (sRec && !rec.spouse && !sRec.spouse && sRec.fem !== rec.fem) {
        if (!(isDominicName(rec.name) && sRec.fem === 0) && !(isDominicName(sRec.name) && rec.fem === 0)) {
          rec.spouse = sRec.id;
          sRec.spouse = rec.id;
        }
      }
    }
  }

  // 4. Procedurally build 3-5 generation ancestry for every Dynasty & root citizen
  const livingAdults = [...ppl.values()].filter((p) => !p.father && !p.mother && !p.canon && (curYear - p.born) >= 18);
  const byDyn = new Map();
  for (const p of livingAdults) {
    if (!byDyn.has(p.dynastyId)) byDyn.set(p.dynastyId, []);
    byDyn.get(p.dynastyId).push(p);
  }

  for (const [dynId, members] of byDyn.entries()) {
    const dyn = dynasties.get(dynId);
    if (!dyn) continue;
    const cult = CULTURES[dyn.culture] || CULTURES.anglo_civic;
    const r = rng('tree:' + worldSeed + ':' + dynId);
    const sn = dyn.surname;
    const usedGiven = new Set(members.map((m) => givenNameOf(m.name)));
    const nextGiven = (fem) => {
      const pool = fem ? cult.f : cult.m;
      for (let k = 0; k < 10; k++) {
        const g = pick(pool, r);
        if (!usedGiven.has(g)) { usedGiven.add(g); return g; }
      }
      return pick(pool, r);
    };

    const earliestChildBorn = Math.min(...members.map((m) => m.born));
    const extraAncGen = r() < 0.45 ? 1 : 0;
    const g2Born = earliestChildBorn - (24 + Math.floor(r() * 9));
    const g1Born = g2Born - (24 + Math.floor(r() * 9));
    const g0Born = g1Born - (24 + Math.floor(r() * 9));
    const founderBorn = extraAncGen ? g0Born - (24 + Math.floor(r() * 8)) : g0Born;

    const mkAncestorCouple = (tag, bornYr, genIdx, patFatherId, patMotherId, keepAliveChance = 0) => {
      const faId = dynId + ':a:' + tag + ':f';
      const moId = dynId + ':a:' + tag + ':m';
      const faAgeLife = 54 + Math.floor(r() * 30);
      const moAgeLife = 56 + Math.floor(r() * 30);
      const faDied = (bornYr + faAgeLife <= curYear || (keepAliveChance === 0 && curYear - bornYr > 62))
        ? Math.min(curYear - 1, Math.max(bornYr + 28, bornYr + faAgeLife))
        : (r() > keepAliveChance && curYear - bornYr > 55 ? Math.min(curYear - 1, bornYr + 52 + Math.floor(r() * 20)) : null);
      const moBorn = bornYr + 1 + Math.floor(r() * 3);
      const moDied = (moBorn + moAgeLife <= curYear || (keepAliveChance === 0 && curYear - moBorn > 62))
        ? Math.min(curYear - 1, Math.max(moBorn + 28, moBorn + moAgeLife))
        : (r() > keepAliveChance && curYear - moBorn > 55 ? Math.min(curYear - 1, moBorn + 52 + Math.floor(r() * 20)) : null);
      const faParentA = patFatherId ? ppl.get(patFatherId)?.traits : null;
      const faParentB = patMotherId ? ppl.get(patMotherId)?.traits : null;
      const fa = addP(makePerson({
        id: faId,
        name: nextGiven(0) + ' ' + sn,
        fem: 0,
        born: bornYr,
        died: faDied,
        causeOfDeath: faDied != null ? pick(CAUSES_OF_DEATH, r) : null,
        father: patFatherId,
        mother: patMotherId,
        spouse: moId,
        dynastyId: dynId,
        culture: dyn.culture,
        occupation: pick(OCCUPATIONS, r),
        wealth: Math.round(180 + r() * 900),
        home: members[0]?.home || 'Esopus',
        state: dyn.state,
        generation: genIdx,
        traits: makeBaseTraits(faId, faParentA, faParentB),
      }));
      const mo = addP(makePerson({
        id: moId,
        name: nextGiven(1) + ' ' + sn,
        fem: 1,
        born: moBorn,
        died: moDied,
        causeOfDeath: moDied != null ? pick(CAUSES_OF_DEATH, r) : null,
        spouse: faId,
        dynastyId: dynId,
        culture: dyn.culture,
        surnameReason: 'marriage',
        occupation: pick(['homemaker', 'seamstress', 'schoolteacher', 'merchant', 'midwife', 'bookkeeper'], r),
        wealth: Math.round(120 + r() * 450),
        home: members[0]?.home || 'Esopus',
        state: dyn.state,
        generation: genIdx,
        traits: makeBaseTraits(moId),
      }));
      if (patFatherId) linkParentChild(ppl, patFatherId, faId);
      if (patMotherId) linkParentChild(ppl, patMotherId, faId);
      return [fa, mo];
    };

    let prevFa = null, prevMo = null;
    if (extraAncGen) {
      const [f0, m0] = mkAncestorCouple('g00', founderBorn, 0, null, null, 0);
      prevFa = f0.id; prevMo = m0.id;
      dyn.founderId = f0.id;
      dyn.foundedYear = founderBorn + 22;
    }
    const [g0Fa, g0Mo] = mkAncestorCouple('g0', g0Born, extraAncGen ? 1 : 0, prevFa, prevMo, 0);
    if (!dyn.founderId) { dyn.founderId = g0Fa.id; dyn.foundedYear = g0Born + 22; }
    const [g1Fa, g1Mo] = mkAncestorCouple('g1', g1Born, extraAncGen ? 2 : 1, g0Fa.id, g0Mo.id, 0);
    const [g2Fa, g2Mo] = mkAncestorCouple('g2a', g2Born, extraAncGen ? 3 : 2, g1Fa.id, g1Mo.id, 0.35);

    let g2bFa = null, g2bMo = null;
    if (members.length >= 2 || r() < 0.55) {
      const bBorn = g2Born + 3 + Math.floor(r() * 4);
      [g2bFa, g2bMo] = mkAncestorCouple('g2b', bBorn, extraAncGen ? 3 : 2, g1Fa.id, g1Mo.id, 0.4);
    }

    members.forEach((m, idx) => {
      const useB = g2bFa && idx % 2 === 1 && (m.born - g2bFa.born >= 17) && (m.born - g2bMo.born >= 16);
      let pFa = useB ? g2bFa : g2Fa;
      let pMo = useB ? g2bMo : g2Mo;
      if (m.born - pFa.born > 48 || m.born - pMo.born > 45) {
        const yBorn = m.born - (24 + Math.floor(r() * 6));
        const [yFa, yMo] = mkAncestorCouple('g3y' + idx, yBorn, extraAncGen ? 4 : 3, g2Fa.id, g2Mo.id, 0.65);
        pFa = yFa; pMo = yMo;
        m.generation = extraAncGen ? 5 : 4;
      } else {
        m.generation = extraAncGen ? 4 : 3;
      }
      if (m.born - pFa.born < 17) pFa.born = m.born - 24;
      if (m.born - pMo.born < 16) pMo.born = m.born - 22;
      if (pFa.died != null && pFa.died < m.born) pFa.died = Math.min(curYear - 1, m.born + 18);
      if (pMo.died != null && pMo.died < m.born) pMo.died = Math.min(curYear - 1, m.born + 18);
      linkParentChild(ppl, pFa.id, m.id);
      linkParentChild(ppl, pMo.id, m.id);
      m.traits = makeBaseTraits('inh:' + worldSeed + ':' + m.id, pFa.traits, pMo.traits);
    });

    const isPlayerDyn = dynId === youDyn.id;
    if ((isPlayerDyn || r() < 0.38) && g2Fa.children.length < 2) {
      const sibFem = r() < 0.5 ? 1 : 0;
      const sibBorn = clamp(members[0].born + (r() < 0.5 ? -3 : 3), g2Mo.born + 18, curYear - 19);
      const sibId = dynId + ':sib:1';
      const sib = addP(makePerson({
        id: sibId,
        name: nextGiven(sibFem) + ' ' + sn,
        fem: sibFem,
        born: sibBorn,
        father: g2Fa.id,
        mother: g2Mo.id,
        dynastyId: dynId,
        culture: dyn.culture,
        occupation: pick(OCCUPATIONS, r),
        wealth: Math.round(140 + r() * 500),
        home: members[0]?.home || 'Esopus',
        state: dyn.state,
        generation: extraAncGen ? 4 : 3,
        traits: makeBaseTraits(sibId, g2Fa.traits, g2Mo.traits),
      }));
      linkParentChild(ppl, g2Fa.id, sib.id);
      linkParentChild(ppl, g2Mo.id, sib.id);
    }
    if (g2bFa && g2bFa.children.length === 0 && (isPlayerDyn || r() < 0.5)) {
      const cFem = r() < 0.5 ? 1 : 0;
      const cBorn = clamp(g2bMo.born + 22 + Math.floor(r() * 6), g2bMo.born + 18, curYear - 19);
      const cId = dynId + ':cousin:1';
      const cousin = addP(makePerson({
        id: cId,
        name: nextGiven(cFem) + ' ' + sn,
        fem: cFem,
        born: cBorn,
        father: g2bFa.id,
        mother: g2bMo.id,
        dynastyId: dynId,
        culture: dyn.culture,
        occupation: pick(OCCUPATIONS, r),
        wealth: Math.round(120 + r() * 480),
        home: members[0]?.home || 'Esopus',
        state: dyn.state,
        generation: extraAncGen ? 4 : 3,
        traits: makeBaseTraits(cId, g2bFa.traits, g2bMo.traits),
      }));
      linkParentChild(ppl, g2bFa.id, cousin.id);
      linkParentChild(ppl, g2bMo.id, cousin.id);
    }
  }

  // 5. Overlay saved deltas from s.gen.d
  const d = store?.d || {};
  for (const [id, patch] of Object.entries(d.ppl || {})) {
    const existing = ppl.get(id);
    if (existing) {
      Object.assign(existing, patch);
      if (patch.father) linkParentChild(ppl, patch.father, id);
      if (patch.mother) linkParentChild(ppl, patch.mother, id);
    } else if (patch && patch.name) {
      const rec = addP(makePerson({ id, ...patch }));
      if (rec.father) linkParentChild(ppl, rec.father, rec.id);
      if (rec.mother) linkParentChild(ppl, rec.mother, rec.id);
      if (rec.dynastyId && !dynasties.has(rec.dynastyId)) {
        ensureDynasty(surnameOf(rec.name), rec.state, rec.culture, rec.born - 60, rec.id);
      }
    }
  }
  for (const [dynId, patch] of Object.entries(d.dyn || {})) {
    const dyn = dynasties.get(dynId);
    if (dyn) Object.assign(dyn, patch);
  }

  // Migrate legacy s.spouse if present
  const legacySpouse = G.career?.s?.spouse;
  if (legacySpouse && legacySpouse.id != null && !youRec.spouse) {
    const spId = String(legacySpouse.id);
    const spRec = ppl.get(spId) || [...ppl.values()].find((x) => x.name === legacySpouse.name);
    if (spRec && !(isDominicName(youRec.name) && spRec.fem === 0)) {
      youRec.spouse = spRec.id;
      spRec.spouse = youRec.id;
    }
  }

  // 6. Populate dynasty member lists, head of house, and emergent starting politics
  for (const dyn of dynasties.values()) dyn.members = [];
  for (const p of ppl.values()) {
    const dyn = dynasties.get(p.dynastyId);
    if (dyn) dyn.members.push(p.id);
  }
  for (const dyn of dynasties.values()) {
    if (!dyn.headId || !ppl.get(dyn.headId) || ppl.get(dyn.headId).died != null) {
      const living = dyn.members.map((id) => ppl.get(id)).filter((x) => x && x.died == null);
      living.sort((a, b) => (b.id === playerId(G) ? 1 : 0) - (a.id === playerId(G) ? 1 : 0) || (a.born - b.born));
      dyn.headId = living[0]?.id || dyn.founderId || dyn.members[0] || null;
    }
  }

  if (store && !store._seededPolitics) {
    store._seededPolitics = 1;
    const dynList = [...dynasties.values()].filter((x) => x.members.length >= 3);
    const pr = rng('dynpol:' + worldSeed);
    for (let i = 0; i < Math.min(6, Math.floor(dynList.length / 2)); i++) {
      const a = dynList[(i * 2) % dynList.length];
      const b = dynList[(i * 2 + 1) % dynList.length];
      if (!a || !b || a.id === b.id) continue;
      if (pr() < 0.5) {
        d.feuds.push({
          id: 'feud:' + i,
          dynA: a.id,
          dynB: b.id,
          cause: pick(['disputed riverfront deed', 'a bitter congressional race', 'an unpaid mercantile charter', 'a broken betrothal a generation ago'], pr),
          sinceDay: Math.max(1, curDay - Math.floor(pr() * 400)),
          intensity: Math.round(35 + pr() * 50),
          resolved: false,
        });
      } else {
        d.alliances.push({
          id: 'ally:' + i,
          dynA: a.id,
          dynB: b.id,
          via: pick(['marriage ties', 'shared shipping venture', 'mutual defense pact', 'joint endowment'], pr),
          sinceDay: Math.max(1, curDay - Math.floor(pr() * 300)),
          active: true,
        });
      }
    }
    for (let i = 0; i < Math.min(5, dynList.length); i++) {
      const a = dynList[i];
      d.claims.push({
        id: 'claim:' + i,
        dynId: a.id,
        target: pick([a.state + ' Riverfront Wharf', 'Old ' + a.surname + ' Mill Estate', a.state + ' Commercial Charter', 'Seat of ' + a.state], pr),
        kind: pick(['property', 'business', 'office', 'title'], pr),
        strength: Math.round(40 + pr() * 55),
        sinceDay: Math.max(1, curDay - Math.floor(pr() * 500)),
        resolved: false,
      });
    }
    if (!d.chronicle.some((e) => e.dynId === youDyn.id)) {
      const founder = ppl.get(youDyn.founderId);
      d.chronicle.push({
        day: 1,
        year: youDyn.foundedYear,
        dynId: youDyn.id,
        kind: 'founding',
        text: youDyn.name + ' was established in ' + youDyn.state + ' by ' + (founder?.name || youName) + ', under the motto "' + youDyn.motto + '".',
      });
    }
  }

  return { ppl, byName, dynasties, builtSeed: worldSeed, builtCount: (G.seed?.npcs?.length || 0) + (G.seed?.people?.length || 0) };
}

export function ensureGenealogy(G) {
  if (!G) return null;
  const curCount = (G.seed?.npcs?.length || 0) + (G.seed?.people?.length || 0);
  if (!G._gen || G._gen.builtCount !== curCount) {
    G._gen = buildWorldGenealogy(G);
  }
  return G._gen;
}

export function resolveId(G, idOrName) {
  const gen = ensureGenealogy(G);
  if (!gen || idOrName == null) return null;
  if (typeof idOrName === 'object') {
    if (idOrName.id != null && gen.ppl.has(String(idOrName.id))) return String(idOrName.id);
    if (idOrName.name) idOrName = idOrName.name;
    else return null;
  }
  const s = String(idOrName);
  if (s === 'you' || s === 'player' || s === playerId(G) || (G.seed?.you?.name && s === G.seed.you.name)) {
    return playerId(G);
  }
  if (gen.ppl.has(s)) return s;
  if (gen.ppl.has('p:' + s)) return 'p:' + s;
  const byN = gen.byName.get(s.toLowerCase());
  if (byN) return byN;
  return null;
}

export function personOf(G, id) {
  const gen = ensureGenealogy(G);
  const rid = resolveId(G, id);
  return rid ? gen.ppl.get(rid) || null : null;
}

// ------------------------------------------------------------------ PUBLIC READ APIs

export function ancestors(G, id, depth = 5) {
  const gen = ensureGenealogy(G);
  const startId = resolveId(G, id);
  if (!startId) return [];
  const visited = new Set([startId]);
  const out = [];
  const queue = [{ id: startId, gen: 0, lineage: 'self' }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.gen >= depth) continue;
    const rec = gen.ppl.get(cur.id);
    if (!rec) continue;
    for (const [pid, side] of [[rec.father, 'paternal'], [rec.mother, 'maternal']]) {
      if (!pid || visited.has(pid)) continue;
      const pRec = gen.ppl.get(pid);
      if (!pRec) continue;
      visited.add(pid);
      const entry = {
        id: pRec.id,
        name: pRec.name,
        fem: pRec.fem,
        born: pRec.born,
        died: pRec.died,
        causeOfDeath: pRec.causeOfDeath,
        generation: cur.gen + 1,
        lineage: cur.gen === 0 ? side : (cur.lineage + ':' + side),
        dynastyId: pRec.dynastyId,
        parents: [pRec.father, pRec.mother].filter(Boolean),
      };
      out.push(entry);
      queue.push({ id: pRec.id, gen: cur.gen + 1, lineage: entry.lineage });
    }
  }
  return out;
}

export function familyOf(G, id) {
  const gen = ensureGenealogy(G);
  const rid = resolveId(G, id);
  if (!rid) return null;
  const rec = gen.ppl.get(rid);
  if (!rec) return null;
  const curYear = yearOfDay(G);
  const dyn = gen.dynasties.get(rec.dynastyId) || null;
  const brief = (pid) => {
    const x = pid ? gen.ppl.get(pid) : null;
    if (!x) return null;
    return {
      id: x.id,
      name: x.name,
      fem: x.fem,
      born: x.born,
      died: x.died,
      causeOfDeath: x.causeOfDeath,
      alive: x.died == null,
      age: (x.died ?? curYear) - x.born,
      dynastyId: x.dynastyId,
      occupation: x.occupation,
      surnameReason: x.surnameReason,
    };
  };

  const father = brief(rec.father);
  const mother = brief(rec.mother);
  const parents = [father, mother].filter(Boolean);

  const sibIds = new Set();
  for (const pid of [rec.father, rec.mother]) {
    const pr = pid ? gen.ppl.get(pid) : null;
    if (!pr) continue;
    for (const cid of pr.children) if (cid !== rec.id) sibIds.add(cid);
  }
  const siblings = [...sibIds].map(brief).filter(Boolean);
  const children = (rec.children || []).map(brief).filter(Boolean);
  const spouse = brief(rec.spouse);
  const exSpouses = (rec.exSpouses || []).map(brief).filter(Boolean);

  const gpIds = new Set();
  for (const pid of [rec.father, rec.mother]) {
    const pr = pid ? gen.ppl.get(pid) : null;
    if (!pr) continue;
    if (pr.father) gpIds.add(pr.father);
    if (pr.mother) gpIds.add(pr.mother);
  }
  const grandparents = [...gpIds].map(brief).filter(Boolean);

  const gcIds = new Set();
  for (const cid of (rec.children || [])) {
    const cr = gen.ppl.get(cid);
    if (!cr) continue;
    for (const gcid of (cr.children || [])) gcIds.add(gcid);
  }
  const grandchildren = [...gcIds].map(brief).filter(Boolean);

  const cousinIds = new Set();
  for (const gpId of gpIds) {
    const gp = gen.ppl.get(gpId);
    if (!gp) continue;
    for (const auId of (gp.children || [])) {
      if (auId === rec.father || auId === rec.mother) continue;
      const au = gen.ppl.get(auId);
      if (!au) continue;
      for (const cid of (au.children || [])) if (cid !== rec.id) cousinIds.add(cid);
    }
  }
  const cousins = [...cousinIds].map(brief).filter(Boolean);

  const inLawIds = new Set();
  if (rec.spouse) {
    const sp = gen.ppl.get(rec.spouse);
    if (sp) {
      if (sp.father) inLawIds.add(sp.father);
      if (sp.mother) inLawIds.add(sp.mother);
      for (const pid of [sp.father, sp.mother]) {
        const pr = pid ? gen.ppl.get(pid) : null;
        for (const sid of (pr?.children || [])) if (sid !== sp.id) inLawIds.add(sid);
      }
    }
  }
  for (const sibId of sibIds) {
    const s = gen.ppl.get(sibId);
    if (s?.spouse) inLawIds.add(s.spouse);
  }
  const inLaws = [...inLawIds].map(brief).filter(Boolean);

  return {
    id: rec.id,
    name: rec.name,
    fem: rec.fem,
    born: rec.born,
    died: rec.died,
    causeOfDeath: rec.causeOfDeath,
    alive: rec.died == null,
    age: (rec.died ?? curYear) - rec.born,
    dynastyId: rec.dynastyId,
    dynastyName: dyn?.name || null,
    houseMotto: dyn?.motto || null,
    culture: rec.culture,
    surname: surnameOf(rec.name),
    surnameReason: rec.surnameReason,
    occupation: rec.occupation,
    wealth: rec.wealth,
    home: rec.home,
    state: rec.state,
    generation: rec.generation,
    upbringing: rec.upbringing,
    schoolTrack: rec.schoolTrack,
    milestones: rec.milestones || [],
    father,
    mother,
    parents,
    spouse,
    exSpouses,
    siblings,
    children,
    grandparents,
    grandchildren,
    cousins,
    inLaws,
    recentEvents: (genStore(G)?.d?.chronicle || []).filter((e) => e.dynId === rec.dynastyId).slice(-8),
  };
}

export function relationshipOf(G, a, b, checkInLaw = true) {
  const gen = ensureGenealogy(G);
  const idA = resolveId(G, a);
  const idB = resolveId(G, b);
  if (!idA || !idB) return { kind: 'unrelated', degree: 99, label: 'Unrelated', blood: false, inLaw: false, married: false, exSpouse: false, rival: false, allied: false };
  if (idA === idB) return { kind: 'self', degree: 0, label: 'Self', blood: true, inLaw: false, married: false, exSpouse: false, rival: false, allied: false };

  const recA = gen.ppl.get(idA);
  const recB = gen.ppl.get(idB);
  const store = genStore(G);
  const rival = !!(store?.d?.feuds || []).some((f) => !f.resolved && ((f.dynA === recA.dynastyId && f.dynB === recB.dynastyId) || (f.dynA === recB.dynastyId && f.dynB === recA.dynastyId)));
  const allied = !!(store?.d?.alliances || []).some((al) => al.active && ((al.dynA === recA.dynastyId && al.dynB === recB.dynastyId) || (al.dynA === recB.dynastyId && al.dynB === recA.dynastyId)));

  const base = { blood: false, inLaw: false, married: false, exSpouse: false, rival, allied };
  if (recA.spouse === idB) return { ...base, kind: 'spouse', degree: 1, label: recB.fem ? 'Wife' : 'Husband', married: true };
  if ((recA.exSpouses || []).includes(idB)) return { ...base, kind: 'ex_spouse', degree: 2, label: 'Former Spouse', exSpouse: true };
  if (recA.father === idB || recA.mother === idB) return { ...base, kind: 'parent', degree: 1, label: recB.fem ? 'Mother' : 'Father', blood: true };
  if (recB.father === idA || recB.mother === idA) return { ...base, kind: 'child', degree: 1, label: recB.fem ? 'Daughter' : 'Son', blood: true };
  if ((recA.father && recA.father === recB.father) || (recA.mother && recA.mother === recB.mother)) {
    return { ...base, kind: 'sibling', degree: 2, label: recB.fem ? 'Sister' : 'Brother', blood: true };
  }

  const ancA = new Map(ancestors(G, idA, 5).map((x) => [x.id, x.generation]));
  const ancB = new Map(ancestors(G, idB, 5).map((x) => [x.id, x.generation]));
  if (ancA.has(idB)) {
    const g = ancA.get(idB);
    return { ...base, kind: g === 2 ? 'grandparent' : 'ancestor', degree: g, label: g === 2 ? (recB.fem ? 'Grandmother' : 'Grandfather') : ('Ancestor (' + g + ' gen)'), blood: true };
  }
  if (ancB.has(idA)) {
    const g = ancB.get(idA);
    return { ...base, kind: g === 2 ? 'grandchild' : 'descendant', degree: g, label: g === 2 ? (recB.fem ? 'Granddaughter' : 'Grandson') : ('Descendant (' + g + ' gen)'), blood: true };
  }
  let bestDeg = 99;
  let bestPair = null;
  for (const [aid, ga] of ancA.entries()) {
    if (ancB.has(aid)) {
      const gb = ancB.get(aid);
      if (ga + gb < bestDeg) { bestDeg = ga + gb; bestPair = [ga, gb]; }
    }
  }
  if (bestPair) {
    const [ga, gb] = bestPair;
    if (ga === 2 && gb === 1) return { ...base, kind: 'aunt_uncle', degree: 3, label: recB.fem ? 'Aunt' : 'Uncle', blood: true };
    if (ga === 1 && gb === 2) return { ...base, kind: 'niece_nephew', degree: 3, label: recB.fem ? 'Niece' : 'Nephew', blood: true };
    if (ga === 2 && gb === 2) return { ...base, kind: 'cousin', degree: 4, label: 'First Cousin', blood: true };
    return { ...base, kind: 'kin', degree: bestDeg, label: 'Distant Kin', blood: true };
  }

  if (checkInLaw && recA.spouse) {
    const spRel = relationshipOf(G, recA.spouse, idB, false);
    if (spRel.blood && spRel.degree <= 2) {
      return { ...base, kind: 'in_law', degree: spRel.degree + 1, label: spRel.label + '-in-law', inLaw: true };
    }
  }
  if (checkInLaw && recB.spouse) {
    const spRel = relationshipOf(G, idA, recB.spouse, false);
    if (spRel.blood && spRel.degree <= 2) {
      return { ...base, kind: 'in_law', degree: spRel.degree + 1, label: spRel.label + '-in-law', inLaw: true };
    }
  }

  return { ...base, kind: 'unrelated', degree: 99, label: 'Unrelated' };
}

export function isCloseKin(G, a, b) {
  const rel = relationshipOf(G, a, b);
  return rel.blood && rel.degree <= 4;
}

export function heritableTraits(G, id) {
  const rec = personOf(G, id);
  if (!rec) return null;
  if (!rec.traits) {
    const fa = rec.father ? personOf(G, rec.father)?.traits : null;
    const mo = rec.mother ? personOf(G, rec.mother)?.traits : null;
    rec.traits = makeBaseTraits('late:' + rec.id, fa, mo);
  }
  return {
    id: rec.id,
    name: rec.name,
    fem: rec.fem,
    personality: { ...rec.traits.personality },
    talents: { ...rec.traits.talents },
    health: { ...rec.traits.health },
    congenital: [...(rec.traits.congenital || [])],
    looks: { ...rec.traits.looks },
    face: { ...rec.traits.looks },
    voice: { ...(rec.traits.voice || { pitch: 1, rate: 1, warmth: 0.5, timbre: 0.5, cadence: 0.5 }) },
    parents: [rec.father, rec.mother].filter(Boolean),
    upbringing: rec.upbringing || null,
  };
}

export function dynastyOf(G, idOrDynId) {
  const gen = ensureGenealogy(G);
  const store = genStore(G);
  let dyn = gen.dynasties.get(String(idOrDynId));
  if (!dyn) {
    const rec = personOf(G, idOrDynId);
    if (rec) dyn = gen.dynasties.get(rec.dynastyId);
  }
  if (!dyn) return null;
  const members = dyn.members.map((mid) => gen.ppl.get(mid)).filter(Boolean);
  const living = members.filter((m) => m.died == null);
  const founder = dyn.founderId ? gen.ppl.get(dyn.founderId) : null;
  const head = dyn.headId ? gen.ppl.get(dyn.headId) : null;
  return {
    ...dyn,
    founderName: founder?.name || null,
    headName: head?.name || null,
    memberCount: members.length,
    livingCount: living.length,
    livingMembers: living.map((m) => ({ id: m.id, name: m.name, born: m.born, fem: m.fem, occupation: m.occupation })),
    claims: (store?.d?.claims || []).filter((c) => c.dynId === dyn.id),
    feuds: (store?.d?.feuds || []).filter((f) => f.dynA === dyn.id || f.dynB === dyn.id),
    alliances: (store?.d?.alliances || []).filter((a) => a.dynA === dyn.id || a.dynB === dyn.id),
    chronicle: (store?.d?.chronicle || []).filter((e) => e.dynId === dyn.id),
  };
}

export function allDynasties(G) {
  const gen = ensureGenealogy(G);
  return [...gen.dynasties.values()]
    .map((d) => ({
      id: d.id,
      name: d.name,
      surname: d.surname,
      motto: d.motto,
      crest: d.crest,
      prestige: d.prestige,
      renown: d.renown,
      memberCount: d.members.length,
      livingCount: d.members.filter((id) => gen.ppl.get(id)?.died == null).length,
      state: d.state,
    }))
    .sort((a, b) => (b.prestige + b.renown) - (a.prestige + a.renown));
}

export function successionLine(G, id) {
  const gen = ensureGenealogy(G);
  const rec = personOf(G, id);
  if (!rec) return [];
  const seen = new Set([rec.id]);
  const heirs = [];
  const push = (pid, relation, priority) => {
    if (!pid || seen.has(pid)) return;
    const x = gen.ppl.get(pid);
    if (!x || x.died != null) return;
    seen.add(pid);
    heirs.push({ id: x.id, name: x.name, fem: x.fem, born: x.born, relation, priority, dynastyId: x.dynastyId });
  };
  const kids = (rec.children || []).map((cid) => gen.ppl.get(cid)).filter(Boolean).sort((a, b) => a.born - b.born);
  for (const k of kids) {
    if (k.died == null) push(k.id, k.fem ? 'Daughter' : 'Son', 1);
    else {
      const gks = (k.children || []).map((gcid) => gen.ppl.get(gcid)).filter(Boolean).sort((a, b) => a.born - b.born);
      for (const gk of gks) push(gk.id, gk.fem ? 'Granddaughter' : 'Grandson', 2);
    }
  }
  if (rec.spouse) push(rec.spouse, 'Spouse', 3);
  const fam = familyOf(G, rec.id);
  for (const s of (fam?.siblings || []).sort((a, b) => a.born - b.born)) push(s.id, s.fem ? 'Sister' : 'Brother', 4);
  for (const p of (fam?.parents || [])) push(p.id, p.fem ? 'Mother' : 'Father', 5);
  for (const c of (fam?.cousins || []).sort((a, b) => a.born - b.born)) push(c.id, 'First Cousin', 6);
  const dyn = gen.dynasties.get(rec.dynastyId);
  if (dyn?.headId) push(dyn.headId, 'Dynasty Head', 7);
  return heirs;
}

// ------------------------------------------------------------------ MUTATION HELPERS

function savePersonDelta(G, rec) {
  const store = genStore(G);
  if (!store || !rec) return;
  store.d.ppl[rec.id] = {
    name: rec.name, fem: rec.fem, born: rec.born, died: rec.died, causeOfDeath: rec.causeOfDeath,
    father: rec.father, mother: rec.mother, spouse: rec.spouse, exSpouses: rec.exSpouses,
    children: rec.children, dynastyId: rec.dynastyId, culture: rec.culture, surnameReason: rec.surnameReason,
    occupation: rec.occupation, wealth: rec.wealth, home: rec.home, state: rec.state,
    generation: rec.generation, upbringing: rec.upbringing, schoolTrack: rec.schoolTrack, milestones: rec.milestones,
  };
}

function saveDynastyDelta(G, dyn) {
  const store = genStore(G);
  if (!store || !dyn) return;
  store.d.dyn[dyn.id] = { prestige: dyn.prestige, renown: dyn.renown, headId: dyn.headId, motto: dyn.motto };
}

export function logChronicle(G, dynId, text, kind = 'event', day = G?.career?.s?.day || 1) {
  const store = genStore(G);
  if (!store) return null;
  const entry = { day, year: yearOfDay(G, day), dynId, kind, text };
  store.d.chronicle.push(entry);
  if (store.d.chronicle.length > 240) store.d.chronicle.splice(0, store.d.chronicle.length - 240);
  return entry;
}

export function recordPrestige(G, idOrDynId, deltaPrestige = 0, deltaRenown = 0, reason = null) {
  const gen = ensureGenealogy(G);
  let dyn = gen.dynasties.get(String(idOrDynId));
  if (!dyn) {
    const rec = personOf(G, idOrDynId);
    if (rec) dyn = gen.dynasties.get(rec.dynastyId);
  }
  if (!dyn) return null;
  dyn.prestige = Math.max(0, Math.round((dyn.prestige || 0) + deltaPrestige));
  dyn.renown = Math.max(0, Math.round((dyn.renown || 0) + deltaRenown));
  saveDynastyDelta(G, dyn);
  if (reason) logChronicle(G, dyn.id, reason, 'deed');
  return dyn;
}

export function recordMarriage(G, idA, idB, day = G?.career?.s?.day || 1, venue = 'the Chapel') {
  ensureGenealogy(G);
  const a = personOf(G, idA);
  const b = personOf(G, idB);
  if (!a || !b || a.id === b.id) return { ok: false, why: 'invalid persons' };
  if ((isDominicName(a.name) && b.fem === 0) || (isDominicName(b.name) && a.fem === 0)) {
    return { ok: false, why: 'ineligible pairing' };
  }
  a.spouse = b.id;
  b.spouse = a.id;
  a.exSpouses = (a.exSpouses || []).filter((x) => x !== b.id);
  b.exSpouses = (b.exSpouses || []).filter((x) => x !== a.id);
  savePersonDelta(G, a);
  savePersonDelta(G, b);

  if (a.dynastyId && b.dynastyId && a.dynastyId !== b.dynastyId) {
    addAlliance(G, a.dynastyId, b.dynastyId, 'marriage of ' + a.name + ' and ' + b.name, day);
  }
  recordPrestige(G, a.dynastyId, 25, 15);
  if (b.dynastyId && b.dynastyId !== a.dynastyId) recordPrestige(G, b.dynastyId, 25, 15);
  logChronicle(G, a.dynastyId, a.name + ' wed ' + b.name + ' at ' + venue + '.', 'marriage', day);
  if (b.dynastyId && b.dynastyId !== a.dynastyId) {
    logChronicle(G, b.dynastyId, b.name + ' wed ' + a.name + ' at ' + venue + '.', 'marriage', day);
  }
  const wedEv = { kind: 'wedding', a: a.id, b: b.id, names: [a.name, b.name], venue, dynastyId: a.dynastyId, day };
  try { bus.emit('family:wedding', wedEv); bus.emit('family:event', wedEv); } catch (e) {}
  return { ok: true, a, b };
}

export function recordDivorce(G, idA, idB, day = G?.career?.s?.day || 1, cause = 'irreconcilable differences') {
  const a = personOf(G, idA);
  const b = personOf(G, idB);
  if (!a || !b) return { ok: false };
  if (a.spouse === b.id) a.spouse = null;
  if (b.spouse === a.id) b.spouse = null;
  if (!a.exSpouses.includes(b.id)) a.exSpouses.push(b.id);
  if (!b.exSpouses.includes(a.id)) b.exSpouses.push(a.id);
  savePersonDelta(G, a);
  savePersonDelta(G, b);
  logChronicle(G, a.dynastyId, a.name + ' and ' + b.name + ' divorced (' + cause + ').', 'divorce', day);
  if (b.dynastyId && b.dynastyId !== a.dynastyId) {
    logChronicle(G, b.dynastyId, b.name + ' and ' + a.name + ' divorced (' + cause + ').', 'divorce', day);
    if (rng('divfeud:' + a.id + ':' + b.id + ':' + day)() < 0.45) {
      addFeud(G, a.dynastyId, b.dynastyId, 'bitter divorce of ' + a.name + ' and ' + b.name, day);
    }
  }
  const divEv = { kind: 'divorce', a: a.id, b: b.id, names: [a.name, b.name], cause, dynastyId: a.dynastyId, day };
  try { bus.emit('family:divorce', divEv); bus.emit('family:event', divEv); } catch (e) {}
  return { ok: true };
}

export function recordBirth(G, fatherId, motherId, { name = null, fem = null, day = G?.career?.s?.day || 1, adoption = false } = {}) {
  const gen = ensureGenealogy(G);
  const fa = fatherId ? personOf(G, fatherId) : null;
  const mo = motherId ? personOf(G, motherId) : null;
  if (!fa && !mo) return null;
  const primary = fa || mo;
  const dyn = gen.dynasties.get(primary.dynastyId);
  const cult = CULTURES[primary.culture] || CULTURES.anglo_civic;
  const r = rng('birth:' + (fa?.id || '') + ':' + (mo?.id || '') + ':' + day + ':' + (primary.children?.length || 0));
  const isFem = fem === 0 || fem === 1 ? fem : (r() < 0.5 ? 1 : 0);
  const familySurname = dyn?.surname || surnameOf(primary.name);
  const given = name ? givenNameOf(name) : pick(isFem ? cult.f : cult.m, r);
  const fullName = given + ' ' + familySurname;
  const childId = 'born:' + day + ':' + gen.ppl.size + ':' + Math.floor(r() * 9999);
  const curYear = yearOfDay(G, day);

  const traits = makeBaseTraits('child:' + childId, fa?.traits, mo?.traits);
  const child = makePerson({
    id: childId, name: fullName, fem: isFem, born: curYear,
    father: fa?.id || null, mother: mo?.id || null,
    dynastyId: primary.dynastyId, culture: primary.culture,
    surnameReason: adoption ? 'adoption' : null,
    occupation: 'infant', wealth: 0, home: primary.home || 'Esopus', state: primary.state || 'Nieuw Oranje',
    generation: (primary.generation ?? 3) + 1, traits,
    upbringing: 'balanced', schoolTrack: 'Common School',
    milestones: [(adoption ? 'Adopted' : 'Born') + ' in ' + curYear],
  });

  gen.ppl.set(child.id, child);
  gen.byName.set(child.name.toLowerCase(), child.id);
  if (fa) { linkParentChild(gen.ppl, fa.id, child.id); savePersonDelta(G, fa); }
  if (mo) { linkParentChild(gen.ppl, mo.id, child.id); savePersonDelta(G, mo); }
  if (dyn && !dyn.members.includes(child.id)) dyn.members.push(child.id);
  savePersonDelta(G, child);

  recordPrestige(G, primary.dynastyId, 15, 10);
  const parentLine = [fa?.name, mo?.name].filter(Boolean).join(' and ');
  logChronicle(G, primary.dynastyId, child.name + ' was ' + (adoption ? 'adopted into the house by ' : 'born to ') + parentLine + '.', 'birth', day);
  const birthEv = { kind: 'birth', personId: child.id, name: child.name, parents: [fa?.id, mo?.id].filter(Boolean), dynastyId: primary.dynastyId, adoption, day };
  try { bus.emit('family:birth', birthEv); bus.emit('family:event', birthEv); } catch (e) {}
  return child;
}

export function recordDeath(G, id, cause = 'natural causes', day = G?.career?.s?.day || 1) {
  const gen = ensureGenealogy(G);
  const rec = personOf(G, id);
  if (!rec || rec.died != null) return null;
  rec.died = yearOfDay(G, day);
  rec.causeOfDeath = cause;
  if (rec.spouse) {
    const sp = gen.ppl.get(rec.spouse);
    if (sp) { sp.spouse = null; savePersonDelta(G, sp); }
    rec.spouse = null;
  }
  savePersonDelta(G, rec);
  logChronicle(G, rec.dynastyId, rec.name + ' passed away (' + cause + ') at age ' + (rec.died - rec.born) + '.', 'death', day);
  const deathEv = { kind: 'death', personId: rec.id, name: rec.name, cause, dynastyId: rec.dynastyId, day };
  try { bus.emit('family:death', deathEv); bus.emit('family:event', deathEv); } catch (e) {}
  return rec;
}

export function setUpbringing(G, childId, focus, schoolTrack = null) {
  const rec = personOf(G, childId);
  if (!rec) return null;
  rec.upbringing = focus;
  if (schoolTrack) rec.schoolTrack = schoolTrack;
  savePersonDelta(G, rec);
  return rec;
}

export function addClaim(G, dynId, target, kind = 'property', strength = 60, day = G?.career?.s?.day || 1) {
  const store = genStore(G);
  if (!store) return null;
  const c = { id: 'claim:' + Date.now().toString(36) + ':' + store.d.claims.length, dynId, target, kind, strength, sinceDay: day, resolved: false };
  store.d.claims.push(c);
  logChronicle(G, dynId, 'Pressed a ' + kind + ' claim on ' + target + '.', 'claim', day);
  return c;
}

export function addFeud(G, dynA, dynB, cause, day = G?.career?.s?.day || 1) {
  const store = genStore(G);
  if (!store || dynA === dynB) return null;
  const existing = store.d.feuds.find((f) => !f.resolved && ((f.dynA === dynA && f.dynB === dynB) || (f.dynA === dynB && f.dynB === dynA)));
  if (existing) { existing.intensity = clamp(existing.intensity + 15, 0, 100); return existing; }
  const f = { id: 'feud:' + store.d.feuds.length + ':' + day, dynA, dynB, cause, sinceDay: day, intensity: 55, resolved: false };
  store.d.feuds.push(f);
  const gen = ensureGenealogy(G);
  const nA = gen.dynasties.get(dynA)?.name || dynA;
  const nB = gen.dynasties.get(dynB)?.name || dynB;
  logChronicle(G, dynA, 'A family feud began with ' + nB + ' over ' + cause + '.', 'feud', day);
  logChronicle(G, dynB, 'A family feud began with ' + nA + ' over ' + cause + '.', 'feud', day);
  return f;
}

export function resolveFeud(G, feudId, day = G?.career?.s?.day || 1) {
  const store = genStore(G);
  const f = (store?.d?.feuds || []).find((x) => x.id === feudId);
  if (!f || f.resolved) return false;
  f.resolved = true;
  const gen = ensureGenealogy(G);
  const nA = gen.dynasties.get(f.dynA)?.name || f.dynA;
  const nB = gen.dynasties.get(f.dynB)?.name || f.dynB;
  logChronicle(G, f.dynA, 'Reconciled the generational feud with ' + nB + '.', 'alliance', day);
  logChronicle(G, f.dynB, 'Reconciled the generational feud with ' + nA + '.', 'alliance', day);
  return true;
}

export function addAlliance(G, dynA, dynB, via = 'marriage ties', day = G?.career?.s?.day || 1) {
  const store = genStore(G);
  if (!store || dynA === dynB) return null;
  const existing = store.d.alliances.find((a) => a.active && ((a.dynA === dynA && a.dynB === dynB) || (a.dynA === dynB && a.dynB === dynA)));
  if (existing) return existing;
  const al = { id: 'ally:' + store.d.alliances.length + ':' + day, dynA, dynB, via, sinceDay: day, active: true };
  store.d.alliances.push(al);
  const gen = ensureGenealogy(G);
  const nA = gen.dynasties.get(dynA)?.name || dynA;
  const nB = gen.dynasties.get(dynB)?.name || dynB;
  logChronicle(G, dynA, 'Forged a house alliance with ' + nB + ' (' + via + ').', 'alliance', day);
  logChronicle(G, dynB, 'Forged a house alliance with ' + nA + ' (' + via + ').', 'alliance', day);
  return al;
}

// ------------------------------------------------------------------ STATS & AUTOMATED VERIFICATION
export function genealogyStats(G) {
  const gen = ensureGenealogy(G);
  let living = 0, deceased = 0, maxDepth = 0;
  for (const p of gen.ppl.values()) {
    if (p.died == null) living++; else deceased++;
  }
  const sample = [...gen.ppl.values()].filter((p) => p.died == null).slice(0, 60);
  for (const p of sample) {
    const ancs = ancestors(G, p.id, 6);
    const d = ancs.reduce((m, x) => Math.max(m, x.generation), 0) + 1;
    if (d > maxDepth) maxDepth = d;
  }
  const store = genStore(G);
  return {
    totalPeople: gen.ppl.size,
    living,
    deceased,
    dynasties: gen.dynasties.size,
    maxGenerations: maxDepth,
    feuds: (store?.d?.feuds || []).filter((f) => !f.resolved).length,
    alliances: (store?.d?.alliances || []).filter((a) => a.active).length,
    claims: (store?.d?.claims || []).filter((c) => !c.resolved).length,
    chronicleEntries: (store?.d?.chronicle || []).length,
  };
}

export function verifyGenealogy(G) {
  const gen = ensureGenealogy(G);
  const errors = [];

  for (const p of gen.ppl.values()) {
    const ancs = ancestors(G, p.id, 10);
    if (ancs.some((a) => a.id === p.id)) {
      errors.push('Cycle detected: ' + p.id + ' (' + p.name + ') is their own ancestor');
    }
    if (p.died != null && p.died < p.born) {
      errors.push('Impossible lifespan: ' + p.id + ' (' + p.name + ') born ' + p.born + ' died ' + p.died);
    }
    for (const pid of [p.father, p.mother]) {
      if (!pid) continue;
      const par = gen.ppl.get(pid);
      if (!par) continue;
      const gap = p.born - par.born;
      if (gap < 15 || gap > 70) {
        errors.push('Impossible parent age gap (' + gap + 'y): ' + par.name + ' (' + par.born + ') -> ' + p.name + ' (' + p.born + ')');
      }
      const pSn = surnameOf(par.name);
      const cSn = surnameOf(p.name);
      if (pid === p.father && pSn !== cSn && !p.surnameReason) {
        errors.push('Unexplained parent-child surname mismatch: father ' + par.name + ' -> child ' + p.name);
      }
    }
    for (const cid of (p.children || [])) {
      const ch = gen.ppl.get(cid);
      if (ch && ch.father !== p.id && ch.mother !== p.id) {
        errors.push('Broken parent-child link: ' + p.id + ' lists ' + cid + ' as child, but child does not reference parent');
      }
    }
    if (isDominicName(p.name) && p.spouse) {
      const sp = gen.ppl.get(p.spouse);
      if (sp && sp.fem === 0) {
        errors.push('Hard rule violation: ' + p.name + ' paired with male spouse ' + sp.name);
      }
    }
  }

  return { ok: errors.length === 0, checked: gen.ppl.size, errors };
}

export function startGenealogy(G) {
  ensureGenealogy(G);
  const api = {
    ensure: () => ensureGenealogy(G),
    familyOf: (a, b) => (b !== undefined ? familyOf(a || G, b) : familyOf(G, a)),
    relationshipOf: (a, b, c) => (c !== undefined ? relationshipOf(a || G, b, c) : relationshipOf(G, a, b)),
    ancestors: (a, b, c) => (c !== undefined ? ancestors(a || G, b, c) : (a && typeof a === 'object' && a.career ? ancestors(a, b, 5) : ancestors(G, a, b ?? 5))),
    heritableTraits: (a, b) => (b !== undefined ? heritableTraits(a || G, b) : heritableTraits(G, a)),
    dynastyOf: (a, b) => (b !== undefined ? dynastyOf(a || G, b) : dynastyOf(G, a)),
    allDynasties: () => allDynasties(G),
    successionLine: (a, b) => (b !== undefined ? successionLine(a || G, b) : successionLine(G, a)),
    personOf: (id) => personOf(G, id),
    playerId: () => playerId(G),
    stats: () => genealogyStats(G),
    verify: () => verifyGenealogy(G),
    recordMarriage: (a, b, day, venue) => recordMarriage(G, a, b, day, venue),
    recordDivorce: (a, b, day, cause) => recordDivorce(G, a, b, day, cause),
    recordBirth: (fa, mo, opts) => recordBirth(G, fa, mo, opts),
    recordDeath: (id, cause, day) => recordDeath(G, id, cause, day),
    recordPrestige: (id, p, r, reason) => recordPrestige(G, id, p, r, reason),
    setUpbringing: (id, focus, school) => setUpbringing(G, id, focus, school),
    addClaim: (dynId, target, kind, str, day) => addClaim(G, dynId, target, kind, str, day),
    addFeud: (a, b, cause, day) => addFeud(G, a, b, cause, day),
    resolveFeud: (id, day) => resolveFeud(G, id, day),
    addAlliance: (a, b, via, day) => addAlliance(G, a, b, via, day),
    logChronicle: (dynId, text, kind, day) => logChronicle(G, dynId, text, kind, day),
  };
  G.genealogy = api;
  if (typeof window !== 'undefined') {
    window.__onu ||= {};
    window.__onu.genealogy = api;
    window.__onu.familyOf = api.familyOf;
    window.__onu.relationshipOf = api.relationshipOf;
    window.__onu.ancestors = api.ancestors;
    window.__onu.heritableTraits = api.heritableTraits;
  }
  return api;
}
