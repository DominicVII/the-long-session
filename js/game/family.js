// Living Dynasty, Succession, Upbringing, Matchmaking & Player Children
// -----------------------------------------------------------------------------
// Manages:
//  - Compact player family state in G.career.s.fam (migrates legacy s.spouse/s.court)
//  - Player pregnancy, delivery, and adoption chain (adds real children to G.seed.npcs + genealogy)
//  - Children's upbringing focus & school/academy tracks shaping inherited traits
//  - Inheritance & succession for wealth, property, businesses, titles & dynasty headship
//  - Matchmaking, house alliances, generational claims & feuds
//  - Emergent daily living-world simulation (courting, marriages, births, aging, deaths)

import { rng, clamp, bus } from '../util.js';
import {
  ensureGenealogy, genStore, personOf, familyOf, dynastyOf, successionLine,
  playerId, yearOfDay, recordMarriage, recordBirth, recordDeath, recordPrestige,
  setUpbringing, logChronicle, addAlliance, resolveFeud, isDominicName, isCloseKin,
  surnameOf,
} from './genealogy.js';

const FAM_VERSION = 1;
const YEAR = 365;

export const UPBRINGINGS = {
  balanced: { label: 'Balanced Home', boost: { warmth: 4, empathy: 4 } },
  scholarship: { label: 'Scholarship & Letters', boost: { scholarship: 10, wit: 6 } },
  statecraft: { label: 'Statecraft & Law', boost: { statecraft: 10, charisma: 6 } },
  martial: { label: 'Martial & Service', boost: { martial: 10, courage: 6, discipline: 4 } },
  stewardship: { label: 'Stewardship & Trade', boost: { stewardship: 10, discipline: 6 } },
  arts: { label: 'Arts & Rhetoric', boost: { charisma: 10, empathy: 6 } },
  trade: { label: 'Craft & Industry', boost: { craft: 10, vigor: 5 } },
};

export const SCHOOL_TRACKS = [
  'Common School',
  'State College',
  'Military Academy',
  'Naval Academy',
  'Air Force Academy',
  'The Academy',
];

export function famStore(G) {
  const s = G?.career?.s;
  if (!s) return null;
  if (!s.fam || s.fam.v !== FAM_VERSION) {
    s.fam = {
      v: FAM_VERSION,
      spouseId: null,
      engagedId: null,
      engagedDay: null,
      weddingDay: null,
      weddingVenue: null,
      cohabiting: false,
      homeName: 'Canal House, Esopus',
      pregnancy: null,
      children: [],
      divorced: [],
      rom: {},        // targetId -> compact romance state
      matches: [],
      lastTickDay: s.day || 1,
    };
    // Migrate legacy s.spouse if present
    if (s.spouse && s.spouse.id != null) {
      s.fam.spouseId = String(s.spouse.id);
      s.fam.weddingDay = s.spouse.day || s.day || 1;
      s.fam.cohabiting = true;
    }
    // Migrate legacy s.court if present
    if (s.court && s.court.id != null) {
      const cid = String(s.court.id);
      s.fam.rom[cid] = {
        stage: 'courting',
        affinity: 35 + (s.court.dates || 0) * 6,
        dates: s.court.dates || 0,
        gifts: 0,
        sinceDay: s.court.since || s.day || 1,
        lastDay: s.court.last || null,
        refusals: 0,
      };
    }
  }
  s.fam.children ||= [];
  s.fam.divorced ||= [];
  s.fam.rom ||= {};
  s.fam.matches ||= [];
  return s.fam;
}

// Sync a newly born/adopted child into G.seed.npcs so they are a real citizen in the world
function syncChildToRegister(G, childRec, day) {
  if (!G?.seed) return;
  G.seed.npcs ||= [];
  if (G.seed.npcs.some((c) => c && String(c.id) === String(childRec.id))) return;
  const lk = childRec.traits?.looks || {};
  const packedLook = [
    lk.skin ?? 0xd8ae8c, 0x2a3545, 0xeef0f4, lk.hair ?? 0x3b2a1e,
    0.72, 0.85, childRec.fem ? 1 : 0, 2, 0, lk.eye ?? 0x3b2a1e, 0, 0,
    lk.faceW ?? 1, lk.jawW ?? 1, lk.browH ?? 1, lk.noseL ?? 1, lk.lipF ?? 1, lk.cheek ?? 1, 0,
  ];
  G.seed.npcs.push({
    id: childRec.id,
    name: childRec.name,
    fem: childRec.fem,
    born: day,
    age: 0,
    stage: 'child',
    look: packedLook,
    family: {
      parents: [childRec.father, childRec.mother].filter(Boolean),
      siblings: [],
      spouse: null,
      children: [],
    },
    home: { town: 'Esopus', street: 'Canal Street', addr: childRec.home || 'Canal House, Esopus' },
    history: (childRec.surnameReason === 'adoption' ? 'Adopted' : 'Born') + ' in ' + yearOfDay(G, day) + '.',
    citizen: true,
    realPerson: true,
    life89: 1,
  });
  G._citIdx = null;
}

export function startPregnancy(G, spouseId, day = G?.career?.s?.day || 1) {
  ensureGenealogy(G);
  const fam = famStore(G);
  if (!fam) return { ok: false, why: 'no career' };
  const pid = playerId(G);
  const you = personOf(G, pid);
  const sp = personOf(G, spouseId || fam.spouseId);
  if (!you || !sp) return { ok: false, why: 'no spouse' };
  if (you.spouse !== sp.id) return { ok: false, why: 'not married' };
  if (you.fem === sp.fem) return { ok: false, why: 'use adoption' };
  if (fam.pregnancy) return { ok: false, why: 'already expecting' };

  const yearDays = (G.seed?.termLength || 52) / 2;
  const gestation = Math.max(14, Math.round(yearDays * 0.72));
  fam.pregnancy = {
    spouseId: sp.id,
    conceivedDay: day,
    dueDay: day + gestation,
    method: 'birth',
  };
  logChronicle(G, you.dynastyId, you.name + ' and ' + sp.name + ' are expecting a child.', 'birth', day);
  G.career?.log?.('You and ' + sp.name + ' are expecting a child.', 'life');
  bus.emit('family:expecting', fam.pregnancy);
  return { ok: true, pregnancy: fam.pregnancy };
}

export function deliverPlayerChild(G, opts = {}) {
  ensureGenealogy(G);
  const fam = famStore(G);
  if (!fam) return { ok: false, why: 'no career' };
  const day = opts.day ?? G?.career?.s?.day ?? 1;
  const pid = playerId(G);
  const you = personOf(G, pid);
  const spId = opts.spouseId || fam.pregnancy?.spouseId || fam.spouseId;
  const sp = spId ? personOf(G, spId) : null;
  if (!you || !sp) return { ok: false, why: 'missing parent' };

  const fatherId = you.fem === 0 ? you.id : sp.id;
  const motherId = you.fem === 1 ? you.id : sp.id;
  const child = recordBirth(G, fatherId, motherId, {
    name: opts.name || null,
    fem: opts.fem ?? null,
    day,
    adoption: false,
  });
  if (!child) return { ok: false, why: 'birth failed' };

  fam.pregnancy = null;
  if (!fam.children.includes(child.id)) fam.children.push(child.id);
  syncChildToRegister(G, child, day);

  G.career?.nudge?.('mood', 8, 0, 100);
  G.career?.nudge?.('approval', 1.2, 0, 100);
  G.career?.log?.('A child, ' + child.name + ', was born to you and ' + sp.name + '.', 'life');
  G.career?.wire?.(you.name + ' and ' + sp.name + ' welcomed a child, ' + child.name + '.', 'The Esopus Courier');
  bus.emit('family:birth', child);
  return { ok: true, child };
}

export function adoptPlayerChild(G, opts = {}) {
  ensureGenealogy(G);
  const fam = famStore(G);
  if (!fam) return { ok: false, why: 'no career' };
  const day = opts.day ?? G?.career?.s?.day ?? 1;
  const pid = playerId(G);
  const you = personOf(G, pid);
  const spId = opts.spouseId || fam.spouseId;
  const sp = spId ? personOf(G, spId) : null;
  if (!you) return { ok: false, why: 'no player' };

  const fee = 40;
  if ((G.career?.s?.cash ?? 0) < fee && !opts.free) {
    return { ok: false, why: 'Adoption registry papers require ƒ' + fee + '.' };
  }
  if (!opts.free && G.career?.s) G.career.s.cash = Math.max(0, (G.career.s.cash || 0) - fee);

  const fatherId = you.fem === 0 ? you.id : (sp?.fem === 0 ? sp.id : you.id);
  const motherId = you.fem === 1 ? you.id : (sp?.fem === 1 ? sp.id : null);
  const child = recordBirth(G, fatherId, motherId, {
    name: opts.name || null,
    fem: opts.fem ?? null,
    day,
    adoption: true,
  });
  if (!child) return { ok: false, why: 'adoption failed' };

  if (!fam.children.includes(child.id)) fam.children.push(child.id);
  syncChildToRegister(G, child, day);

  G.career?.nudge?.('mood', 7, 0, 100);
  G.career?.log?.('You adopted ' + child.name + ' into your family.', 'life');
  G.career?.wire?.(you.name + (sp ? ' and ' + sp.name : '') + ' welcomed ' + child.name + ' into the household by adoption.', 'The Esopus Courier');
  bus.emit('family:birth', child);
  return { ok: true, child };
}

export function setChildUpbringing(G, childId, focus, schoolTrack = null) {
  const cfg = UPBRINGINGS[focus] || UPBRINGINGS.balanced;
  const rec = setUpbringing(G, childId, focus, schoolTrack);
  if (!rec) return { ok: false, why: 'child not found' };
  if (rec.traits) {
    for (const [k, delta] of Object.entries(cfg.boost)) {
      if (k in rec.traits.talents) rec.traits.talents[k] = clamp(rec.traits.talents[k] + Math.round(delta * 0.4), 5, 98);
      if (k in rec.traits.personality) rec.traits.personality[k] = clamp(rec.traits.personality[k] + Math.round(delta * 0.4), 5, 98);
      if (k in rec.traits.health) rec.traits.health[k] = clamp(rec.traits.health[k] + Math.round(delta * 0.4), 5, 98);
    }
  }
  logChronicle(G, rec.dynastyId, rec.name + "'s upbringing was set to " + cfg.label + (schoolTrack ? ' (' + schoolTrack + ')' : '') + '.', 'upbringing');
  return { ok: true, child: rec };
}

export function checkChildMilestones(G, childId, day = G?.career?.s?.day || 1) {
  const rec = personOf(G, childId);
  if (!rec || rec.died != null) return [];
  const age = yearOfDay(G, day) - rec.born;
  rec.milestones ||= [];
  const added = [];
  const has = (tag) => rec.milestones.some((m) => m.includes(tag));
  const focus = UPBRINGINGS[rec.upbringing] || UPBRINGINGS.balanced;

  if (age >= 5 && !has('Common School')) {
    const m = 'Age 5: Entered Common School (' + focus.label + ')';
    rec.milestones.push(m);
    rec.occupation = 'schoolchild';
    added.push(m);
    logChronicle(G, rec.dynastyId, rec.name + ' began attending Common School.', 'milestone', day);
  }
  if (age >= 10 && !has('Aptitude')) {
    const m = 'Age 10: Aptitude emerging in ' + focus.label;
    rec.milestones.push(m);
    added.push(m);
    if (rec.traits) {
      for (const [k, v] of Object.entries(focus.boost)) {
        if (k in rec.traits.talents) rec.traits.talents[k] = clamp(rec.traits.talents[k] + Math.round(v * 0.6), 5, 98);
      }
    }
    logChronicle(G, rec.dynastyId, rec.name + ' showed strong promise in ' + focus.label + '.', 'milestone', day);
  }
  if (age >= 14 && !has('Track')) {
    const track = rec.schoolTrack || 'State College';
    const m = 'Age 14: Preparing for ' + track + ' (Track)';
    rec.milestones.push(m);
    added.push(m);
    logChronicle(G, rec.dynastyId, rec.name + ' entered upper studies bound for ' + track + '.', 'milestone', day);
  }
  if (age >= 18 && !has('Came of age')) {
    const track = rec.schoolTrack || 'State College';
    const m = 'Age 18: Came of age — ' + track;
    rec.milestones.push(m);
    rec.occupation = track === 'Military Academy' ? 'officer cadet' : track === 'Naval Academy' ? 'midshipman' : track === 'Air Force Academy' ? 'flight cadet' : 'scholar';
    added.push(m);
    recordPrestige(G, rec.dynastyId, 20, 12, rec.name + ' came of age and entered ' + track + '.');
  }
  if (added.length) setUpbringing(G, rec.id, rec.upbringing || 'balanced', rec.schoolTrack);
  return added;
}

// ------------------------------------------------------------------ SUCCESSION & INHERITANCE

export function resolveSuccession(G, deceasedId, day = G?.career?.s?.day || 1) {
  const gen = ensureGenealogy(G);
  const dec = personOf(G, deceasedId);
  if (!dec) return { ok: false, why: 'not found' };
  const heirs = successionLine(G, dec.id);
  const primary = heirs[0] ? personOf(G, heirs[0].id) : null;
  if (!primary) return { ok: false, why: 'no living heir' };

  const estate = Math.max(0, Math.round(dec.wealth || 0));
  primary.wealth = (primary.wealth || 0) + estate;
  dec.wealth = 0;

  const dyn = gen.dynasties.get(dec.dynastyId);
  if (dyn && dyn.headId === dec.id) {
    dyn.headId = primary.id;
  }
  logChronicle(G, dec.dynastyId, primary.name + ' (' + heirs[0].relation + ') inherited the estate of ' + dec.name + ' (ƒ' + estate + ') and the family seat.', 'succession', day);
  return { ok: true, heir: primary, estate, relation: heirs[0].relation };
}

// ------------------------------------------------------------------ MATCHMAKING & ALLIANCES

export function proposeMatch(G, kinId, targetId, day = G?.career?.s?.day || 1) {
  ensureGenealogy(G);
  const fam = famStore(G);
  const a = personOf(G, kinId);
  const b = personOf(G, targetId);
  if (!a || !b) return { ok: false, why: 'Person not found.' };
  if (a.died != null || b.died != null) return { ok: false, why: 'Both must be living.' };
  if (a.spouse || b.spouse) return { ok: false, why: 'One of them is already married.' };
  if (a.fem === b.fem) return { ok: false, why: 'House matchmaking pairs opposite-sex spouses.' };
  if ((isDominicName(a.name) && b.fem === 0) || (isDominicName(b.name) && a.fem === 0)) {
    return { ok: false, why: 'Ineligible pairing.' };
  }
  if (isCloseKin(G, a.id, b.id)) return { ok: false, why: 'Too closely related.' };

  const dynA = dynastyOf(G, a.dynastyId);
  const dynB = dynastyOf(G, b.dynastyId);
  const feud = (dynA?.feuds || []).some((f) => !f.resolved && (f.dynA === b.dynastyId || f.dynB === b.dynastyId));
  const prestigeDiff = ((dynA?.prestige || 50) - (dynB?.prestige || 50)) / 300;
  const chance = clamp(0.42 + prestigeDiff - (feud ? 0.30 : 0), 0.10, 0.88);
  const roll = rng('match:' + a.id + ':' + b.id + ':' + day)();
  if (roll < chance) {
    recordMarriage(G, a.id, b.id, day, 'the Family Seat');
    fam?.matches.push({ a: a.id, b: b.id, day, accepted: true });
    G.career?.log?.('Arranged a match between ' + a.name + ' and ' + b.name + '.', 'life');
    return { ok: true, accepted: true, text: b.name + ' and ' + (dynB?.name || 'their family') + ' accepted the match! A house alliance has been forged.' };
  }
  fam?.matches.push({ a: a.id, b: b.id, day, accepted: false });
  return { ok: true, accepted: false, text: (dynB?.name || b.name) + ' declined the match' + (feud ? ', citing the feud between the houses.' : ' for now.') };
}

export function familyAtHome(G) {
  const fam = famStore(G);
  const members = [];
  if (fam?.spouseId && fam.cohabiting) {
    const sp = familyOf(G, fam.spouseId);
    if (sp && sp.alive) members.push({ ...sp, roleAtHome: 'Spouse' });
  }
  for (const cid of (fam?.children || [])) {
    const ch = familyOf(G, cid);
    if (ch && ch.alive) members.push({ ...ch, roleAtHome: ch.age < 18 ? 'Child' : 'Grown Child' });
  }
  return members;
}

// ------------------------------------------------------------------ DAILY LIVING-WORLD TICK

export function tickFamilyDay(G, day = G?.career?.s?.day || 1) {
  const gen = ensureGenealogy(G);
  const fam = famStore(G);
  if (!gen || !fam) return;
  if (day <= fam.lastTickDay) return;

  for (let d = fam.lastTickDay + 1; d <= day; d++) {
    // 1. Check player pregnancy delivery
    if (fam.pregnancy && d >= fam.pregnancy.dueDay) {
      deliverPlayerChild(G, { day: d });
    }
    // 2. Check player children milestones
    for (const cid of fam.children) {
      checkChildMilestones(G, cid, d);
    }
    // 3. Emergent background dynasty events (lightweight, deterministic, every 7 days)
    if (d % 7 === 0) {
      const curYear = yearOfDay(G, d);
      const r = rng('famtic:' + d + ':' + (genStore(G)?.seed || 1));
      const living = [...gen.ppl.values()].filter((p) => p.died == null && p.id !== playerId(G) && !p.canon);
      // Occasional natural death of elderly citizens (age >= 72) + succession
      const elders = living.filter((p) => (curYear - p.born) >= 72);
      if (elders.length && r() < 0.08) {
        const who = elders[Math.floor(r() * elders.length)];
        recordDeath(G, who.id, 'old age', d);
        resolveSuccession(G, who.id, d);
      }
      // Occasional NPC marriage between unrelated eligible adults
      const singles = living.filter((p) => !p.spouse && (curYear - p.born) >= 21 && (curYear - p.born) <= 45);
      if (singles.length >= 2 && r() < 0.12) {
        const a = singles[Math.floor(r() * singles.length)];
        const b = singles.find((o) => o.id !== a.id && o.fem !== a.fem && Math.abs(o.born - a.born) <= 8 && !isCloseKin(G, a.id, o.id) && !(isDominicName(a.name) && o.fem === 0) && !(isDominicName(o.name) && a.fem === 0));
        if (b) recordMarriage(G, a.id, b.id, d, a.home || 'Esopus');
      }
      // Occasional NPC birth for married couples of childbearing age
      const marriedWomen = living.filter((p) => p.fem === 1 && p.spouse && (curYear - p.born) >= 20 && (curYear - p.born) <= 42 && (p.children?.length || 0) < 5);
      if (marriedWomen.length && r() < 0.10) {
        const mo = marriedWomen[Math.floor(r() * marriedWomen.length)];
        const fa = gen.ppl.get(mo.spouse);
        if (fa && fa.died == null && fa.id !== playerId(G)) {
          const baby = recordBirth(G, fa.id, mo.id, { day: d });
          if (baby) syncChildToRegister(G, baby, d);
        }
      }
    }
    fam.lastTickDay = d;
  }
}

export function startFamily(G) {
  ensureGenealogy(G);
  famStore(G);
  bus.on('newday', (d) => { try { tickFamilyDay(G, d ?? G.career.s.day); } catch (e) { console.warn('family tick', e); } });
  const api = {
    store: () => famStore(G),
    startPregnancy: (spId, d) => startPregnancy(G, spId, d),
    deliverChild: (opts) => deliverPlayerChild(G, opts),
    adoptChild: (opts) => adoptPlayerChild(G, opts),
    setUpbringing: (id, focus, track) => setChildUpbringing(G, id, focus, track),
    checkMilestones: (id, d) => checkChildMilestones(G, id, d),
    resolveSuccession: (id, d) => resolveSuccession(G, id, d),
    proposeMatch: (a, b, d) => proposeMatch(G, a, b, d),
    reconcileFeud: (id, d) => resolveFeud(G, id, d),
    atHome: () => familyAtHome(G),
    tickFamilyDay: (G2, d) => tickFamilyDay(G2 || G, d),
    UPBRINGINGS,
    SCHOOL_TRACKS,
  };
  G.family = api;
  if (typeof window !== 'undefined') {
    window.__onu ||= {};
    window.__onu.family = api;
  }
  return api;
}
