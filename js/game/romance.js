// Player Romance, Courtship, Dates, Engagement, Wedding, Cohabitation, Kids, Divorce & Reconciliation
// -----------------------------------------------------------------------------
// Extends js/game/court.js cleanly. No fixed outcomes: every response emerges
// from compatibility, personality traits, relationship history, finances, and
// life stage via seeded, state-dependent randomness.
//
// Hard rules:
//  - Only a current, undivorced marriage counts as married (fixes former-spouse bug).
//  - Opposite-sex player pairings only; never pair any Dominic character with a male.
//  - Tasteful, family-life focused; no explicit content.

import { rng, clamp, bus } from '../util.js';
import {
  ensureGenealogy, personOf, familyOf, heritableTraits, dynastyOf,
  playerId, yearOfDay, recordMarriage, recordDivorce, recordPrestige,
  logChronicle, isFormerSpouseText, isDominicName, inferFem, isCloseKin,
  resolveId,
} from './genealogy.js';
import { famStore, startPregnancy, adoptPlayerChild } from './family.js';

export const DATE_VENUES = [
  { id: 'diner', name: 'Esopus Diner', cost: 8, vibe: 'warm', desc: 'coffee, pie, and a quiet booth by the window' },
  { id: 'park', name: 'Riverfront Park', cost: 0, vibe: 'calm', desc: 'a long walk along the water under the elms' },
  { id: 'hotel', name: 'The Grand Hotel Dining Room', cost: 24, vibe: 'formal', desc: 'candlelight, linen, and a corner table away from the press' },
  { id: 'stadium', name: 'Capitol Stadium', cost: 14, vibe: 'lively', desc: 'afternoon sun, League pennants, and shouting at the umpire' },
  { id: 'bistro', name: 'Canal Street Bistro', cost: 18, vibe: 'intimate', desc: 'warm bread, river breeze, and unhurried conversation' },
];

export const WEDDING_VENUES = [
  { id: 'chapel', name: 'College Chapel', cost: 120, desc: 'stained glass, bell tower, and oak pews' },
  { id: 'hotel', name: 'Grand Hotel Ballroom', cost: 260, desc: 'chandeliers, string quartet, and a full banquet' },
  { id: 'park', name: 'Riverfront Park Pavilion', cost: 80, desc: 'open air by the water under strung lanterns' },
  { id: 'home', name: 'Your Canal House', cost: 45, desc: 'an intimate ceremony in the parlor with close kin' },
];

function playerFem(G) {
  const you = personOf(G, playerId(G));
  if (you) return you.fem;
  return inferFem(G.seed?.you, G.seed?.you?.name || '');
}

function targetFem(G, n, p) {
  const rec = resolveTarget(G, n, p);
  if (rec) return rec.fem;
  return inferFem(p || n, n?.name || p?.name || '');
}

export function resolveTarget(G, n, p) {
  ensureGenealogy(G);
  const candidates = [n?.id, p?.id, n?.name, p?.name].filter((x) => x != null);
  for (const c of candidates) {
    const rec = personOf(G, c);
    if (rec && rec.id !== playerId(G)) return rec;
  }
  return null;
}

/**
 * Only a CURRENT, UNDIVORCED marriage counts as married!
 * Fixes MARS audit Family 1: "Edith Taylor, soldier (former)" / marital: "divorced".
 */
export function isCurrentlyMarried(G) {
  ensureGenealogy(G);
  const fam = famStore(G);
  const s = G?.career?.s;
  if (fam?.spouseId) {
    const sp = personOf(G, fam.spouseId);
    if (sp && sp.died == null && !fam.divorced.includes(sp.id)) return true;
  }
  const you = personOf(G, playerId(G));
  if (you?.spouse) {
    const sp = personOf(G, you.spouse);
    if (sp && sp.died == null && !(fam?.divorced || []).includes(sp.id)) return true;
  }
  if (s?.spouse && s.spouse.id != null && !(fam?.divorced || []).includes(String(s.spouse.id))) {
    return true;
  }
  const rawSeedSpouse = G?.seed?.you?.kin?.spouse;
  if (rawSeedSpouse && !isFormerSpouseText(rawSeedSpouse)) {
    const marital = String(G?.seed?.you?.family?.marital || '').toLowerCase();
    if (marital !== 'divorced' && marital !== 'widowed' && marital !== 'single') {
      return true;
    }
  }
  return false;
}

export function currentSpouseId(G) {
  const fam = famStore(G);
  if (fam?.spouseId && !fam.divorced.includes(fam.spouseId)) return fam.spouseId;
  const you = personOf(G, playerId(G));
  if (you?.spouse && !(fam?.divorced || []).includes(you.spouse)) return you.spouse;
  if (G?.career?.s?.spouse?.id != null) return resolveId(G, G.career.s.spouse.id);
  return null;
}

export function isTargetFree(G, n, p) {
  const rec = resolveTarget(G, n, p);
  const curYear = yearOfDay(G);
  if (rec) {
    if (rec.died != null) return false;
    if (curYear - rec.born < 21) return false;
    if (rec.spouse && rec.spouse !== playerId(G)) return false;
  } else if (p) {
    if ((p.kin?.age ?? p.age ?? 30) < 21) return false;
    if (p.kin?.spouse && !isFormerSpouseText(p.kin.spouse)) return false;
  } else {
    return false;
  }
  return true;
}

export function isEligiblePartner(G, n, p) {
  const rec = resolveTarget(G, n, p);
  if (!rec) return false;
  if (rec.died != null) return false;
  const curYear = yearOfDay(G);
  if (curYear - rec.born < 21) return false;
  if (isCloseKin(G, playerId(G), rec.id)) return false;
  // Hard opposite-sex rule for player romance & explicit Dominic guard
  const pFem = playerFem(G);
  const tFem = targetFem(G, n, p);
  if (pFem === tFem) return false;
  if (isDominicName(G?.seed?.you?.name) && tFem === 0) return false;
  return true;
}

export function romanceState(G, targetId) {
  const fam = famStore(G);
  if (!fam) return null;
  const rid = resolveId(G, targetId) || String(targetId);
  if (!fam.rom[rid]) {
    const spId = currentSpouseId(G);
    const you = personOf(G, playerId(G));
    const isDiv = (fam.divorced || []).includes(rid) || (you?.exSpouses || []).includes(rid);
    fam.rom[rid] = {
      stage: spId === rid ? 'married' : fam.engagedId === rid ? 'engaged' : isDiv ? 'divorced' : 'stranger',
      affinity: spId === rid ? 75 : 0,
      dates: 0,
      gifts: 0,
      sinceDay: null,
      lastDay: null,
      refusals: 0,
      venues: [],
    };
  }
  return fam.rom[rid];
}

/**
 * Emergent 0-100 compatibility score from personality traits, dynasty politics & relationship history.
 */
export function compatibilityOf(G, targetId) {
  const youT = heritableTraits(G, playerId(G));
  const tarT = heritableTraits(G, targetId);
  if (!youT || !tarT) return 50;
  const keys = ['warmth', 'ambition', 'courage', 'wit', 'discipline', 'empathy'];
  let diffSum = 0;
  for (const k of keys) diffSum += Math.abs((youT.personality[k] ?? 50) - (tarT.personality[k] ?? 50));
  const traitMatch = clamp(100 - Math.round((diffSum / keys.length) * 1.35), 15, 96);
  const rel = G.career?.rel?.(targetId)?.[0] ?? 0;
  const youRec = personOf(G, playerId(G));
  const tarRec = personOf(G, targetId);
  const sameCulture = youRec && tarRec && youRec.culture === tarRec.culture ? 6 : 0;
  const dyn = youRec ? dynastyOf(G, youRec.dynastyId) : null;
  const feudPen = dyn?.feuds?.some((f) => !f.resolved && (f.dynA === tarRec?.dynastyId || f.dynB === tarRec?.dynastyId)) ? -18 : 0;
  const allyBonus = dyn?.alliances?.some((a) => a.active && (a.dynA === tarRec?.dynastyId || a.dynB === tarRec?.dynastyId)) ? 8 : 0;
  return clamp(Math.round(traitMatch * 0.72 + (rel + 40) * 0.22 + sameCulture + feudPen + allyBonus), 5, 98);
}

export function stageHint(G, targetId) {
  const st = romanceState(G, targetId);
  const comp = compatibilityOf(G, targetId);
  const rel = G.career?.rel?.(targetId)?.[0] ?? 0;
  const labels = {
    stranger: 'Getting to know each other',
    acquaintance: 'Acquainted',
    warming: 'Warming up',
    courting: 'Courting',
    engaged: 'Engaged',
    married: 'Married',
    divorced: 'Divorced',
  };
  return (labels[st?.stage] || 'Getting to know each other') + ' · Compatibility ' + comp + '% · Rel ' + Math.round(rel);
}

// ------------------------------------------------------------------ DIALOGUE CHOICES

export function romanceChoices(G, n, p) {
  const rec = resolveTarget(G, n, p);
  if (!rec) return [];
  if (!isEligiblePartner(G, n, p)) return [];

  const fam = famStore(G);
  const s = G.career.s;
  const st = romanceState(G, rec.id);
  const spId = currentSpouseId(G);
  const married = isCurrentlyMarried(G);
  const hint = stageHint(G, rec.id);
  const out = [];

  // 1. Married to THIS person
  if (spId === rec.id) {
    if (!fam.cohabiting) out.push({ t: 'Ask them to move in with you at Canal House.', sub: 'Cohabitation · Married', k: 'rom:movein' });
    if (!fam.pregnancy) out.push({ t: 'Talk about having a child together.', sub: 'Start a family · Pregnancy', k: 'rom:kids' });
    else out.push({ t: 'Ask how they are feeling about the baby.', sub: 'Due Day ' + fam.pregnancy.dueDay, k: 'rom:expecting' });
    out.push({ t: 'Talk about adopting a child together.', sub: 'Adoption registry (ƒ40)', k: 'rom:adopt' });
    out.push({ t: 'Spend an evening together.', sub: hint, k: 'rom:evening' });
    out.push({ t: 'We need to talk about divorce.', sub: 'Ends marriage', k: 'rom:divorce' });
    return out;
  }

  // 2. Engaged to THIS person
  if (fam.engagedId === rec.id) {
    out.push({ t: 'Hold our wedding ceremony at College Chapel (ƒ120).', sub: 'Wedding · Ceremony & Guests', k: 'rom:wed:chapel' });
    out.push({ t: 'Hold our wedding ceremony at the Grand Hotel (ƒ260).', sub: 'Grand Wedding · Banquet', k: 'rom:wed:hotel' });
    out.push({ t: 'Hold an intimate wedding at Canal House (ƒ45).', sub: 'Home Wedding', k: 'rom:wed:home' });
    out.push({ t: 'Go on a date together.', sub: hint, k: 'rom:date:bistro' });
    out.push({ t: 'Call off the engagement.', sub: 'Ends engagement', k: 'rom:break_engage' });
    return out;
  }

  // If player is married to someone else or engaged to someone else, no new romance options
  if (married || fam.engagedId) return [];
  if (!isTargetFree(G, n, p)) return [];

  // 3. Divorced from THIS person -> reconciliation possible
  if (st.stage === 'divorced') {
    out.push({ t: 'Ask if we can reconcile and try again.', sub: 'Reconciliation · ' + hint, k: 'rom:reconcile' });
    return out;
  }

  // 4. Courting THIS person
  if (st.stage === 'courting') {
    const vIdx = (st.dates || 0) % DATE_VENUES.length;
    const v = DATE_VENUES[vIdx];
    out.push({ t: 'Ask them on a date to ' + v.name + (v.cost ? ' (ƒ' + v.cost + ')' : '') + '.', sub: 'Courting · ' + st.dates + ' dates · ' + hint, k: 'rom:date:' + v.id });
    out.push({ t: 'Give them a thoughtful gift (ƒ15).', sub: 'Builds warmth', k: 'rom:gift' });
    const ready = st.dates >= 1 && st.affinity >= 34;
    out.push({ t: 'Will you marry me?', sub: ready ? 'Proposal · Strong bond' : 'Proposal · Early (may decline)', k: 'rom:propose' });
    out.push({ t: 'I think we should stop seeing each other.', sub: 'End courtship', k: 'rom:end' });
    return out;
  }

  // 5. Stranger / Acquaintance / Warming — ALWAYS reachable on first conversation!
  out.push({ t: 'Pay them a genuine compliment.', sub: hint, k: 'rom:compliment' });
  out.push({ t: 'Give them a small gift (ƒ15).', sub: 'Thoughtful gesture', k: 'rom:gift' });
  out.push({ t: 'Spend a few minutes getting to know them.', sub: 'Builds rapport', k: 'rom:time' });
  out.push({ t: 'Ask them out on a date to Esopus Diner.', sub: st.affinity >= 10 ? 'Ready to ask out' : 'Early — depends on compatibility', k: 'rom:askout' });
  return out;
}

// ------------------------------------------------------------------ ACTIONS (NO FIXED OUTCOMES)

export async function romanceAct(G, n, p, k, opts = {}) {
  const rec = resolveTarget(G, n, p);
  if (!rec) return 'They step back, uncertain of what you mean.';
  if (!isEligiblePartner(G, n, p)) return 'They smile politely and change the subject.';

  const C = G.career;
  const s = C.s;
  const fam = famStore(G);
  const st = romanceState(G, rec.id);
  const day = s.day || 1;
  const comp = compatibilityOf(G, rec.id);
  const rel = C.rel?.(rec.id)?.[0] ?? C.rel?.(n?.id)?.[0] ?? 0;
  const bump = (delta) => {
    if (n?.id != null) C.bumpRel?.(n.id, delta);
    else C.bumpRel?.(rec.id, delta);
  };
  const traits = heritableTraits(G, rec.id)?.personality || { warmth: 50, empathy: 50, discipline: 50 };
  const attemptSalt = (st.dates || 0) + (st.gifts || 0) + (st.refusals || 0) + (opts.salt || 0);
  const roll = rng('rom:' + k + ':' + rec.id + ':' + day + ':' + attemptSalt)();

  // Normalize legacy court.js keys
  if (k === 'woo') k = 'rom:askout';
  if (k === 'date') k = 'rom:date:hotel';
  if (k === 'propose') k = 'rom:propose';
  if (k === 'unwoo') k = 'rom:end';

  // --- Compliment
  if (k === 'rom:compliment') {
    const chance = clamp(0.32 + comp / 160 + (traits.warmth - 50) / 220 + rel / 200, 0.12, 0.92);
    st.lastDay = day;
    if (roll < chance) {
      st.affinity = clamp(st.affinity + 7, 0, 100);
      if (st.stage === 'stranger') st.stage = 'acquaintance';
      else if (st.stage === 'acquaintance' && st.affinity >= 14) st.stage = 'warming';
      bump(3);
      return 'They color slightly and smile. "That is genuinely kind of you to say. Most people in this town are in too much of a hurry to notice."';
    }
    st.refusals++;
    bump(-1);
    return 'They give you a measured look. "Flattery comes cheaply around the Capitol. Let us keep our footing."';
  }

  // --- Gift
  if (k === 'rom:gift') {
    const cost = 15;
    if ((s.cash || 0) < cost) return 'You check your purse — you do not have ƒ' + cost + ' on hand right now.';
    s.cash = Math.max(0, (s.cash || 0) - cost);
    st.gifts++;
    st.lastDay = day;
    const chance = clamp(0.45 + comp / 150 + (traits.warmth - 50) / 250, 0.2, 0.95);
    if (roll < chance) {
      st.affinity = clamp(st.affinity + 10, 0, 100);
      if (st.stage === 'stranger' || st.stage === 'acquaintance') st.stage = 'warming';
      bump(4);
      C.log?.('Gave a thoughtful gift to ' + rec.name + '.', 'life');
      return 'They accept it with genuine warmth. "You remembered. Thank you — truly."';
    }
    st.refusals++;
    return 'They hesitate before taking it. "You really should not spend your money on me. We barely know each other."';
  }

  // --- Spend time talking
  if (k === 'rom:time') {
    st.lastDay = day;
    if (G.clock) G.clock.minute += 30;
    const gain = comp >= 55 ? 8 : 5;
    st.affinity = clamp(st.affinity + gain, 0, 100);
    if (st.stage === 'stranger') st.stage = 'acquaintance';
    else if (st.stage === 'acquaintance' && st.affinity >= 12) st.stage = 'warming';
    bump(2);
    return 'You talk unhurriedly for half an hour about family, books, and the life of the town. The ease between you grows.';
  }

  // --- Ask out (starts courtship)
  if (k === 'rom:askout') {
    const chance = clamp(0.12 + (comp - 35) / 110 + st.affinity / 95 + rel / 160 - st.refusals * 0.08, 0.05, 0.92);
    st.lastDay = day;
    if (roll < chance) {
      st.stage = 'courting';
      st.sinceDay = day;
      st.affinity = clamp(st.affinity + 8, 0, 100);
      s.court = { id: rec.id, name: rec.name, since: day, last: day, dates: st.dates };
      bump(4);
      C.log?.('You began courting ' + rec.name + '.', 'life');
      logChronicle(G, personOf(G, playerId(G))?.dynastyId, G.seed.you?.name + ' began courting ' + rec.name + '.', 'romance', day);
      return 'They look at you for a quiet moment, then smile. "Yes — I would like that. Meet me at the diner, away from the crowds."';
    }
    st.refusals++;
    bump(-2);
    return comp < 40
      ? 'They shake their head gently. "I appreciate the honesty, but we are not well matched. I would rather not lead you on."'
      : 'They pause. "Not yet. Ask me again when we know each other a little better."';
  }

  // --- Venue Date
  if (k.startsWith('rom:date:')) {
    const vid = k.split(':')[2] || 'diner';
    const venue = DATE_VENUES.find((v) => v.id === vid) || DATE_VENUES[0];
    if ((s.cash || 0) < venue.cost) return 'You do not have ƒ' + venue.cost + ' for ' + venue.name + ' right now.';
    s.cash = Math.max(0, (s.cash || 0) - venue.cost);
    if (G.clock) G.clock.minute += 90;
    st.dates++;
    st.lastDay = day;
    if (!st.venues.includes(venue.id)) st.venues.push(venue.id);
    const great = roll < clamp(0.45 + comp / 160 + st.affinity / 200, 0.15, 0.94);
    st.affinity = clamp(st.affinity + (great ? 12 : 4), 0, 100);
    bump(great ? 6 : 2);
    if (s.court && String(s.court.id) === rec.id) { s.court.dates = st.dates; s.court.last = day; }
    C.log?.('Date with ' + rec.name + ' at ' + venue.name + (great ? ' — went wonderfully.' : '.'), 'life');
    return great
      ? 'At ' + venue.name + ' — ' + venue.desc + '. You lose track of the hour and walk home talking as if you had known each other for years.'
      : 'At ' + venue.name + ' — ' + venue.desc + '. Pleasant company, though a few silences linger as you feel out each other’s minds.';
  }

  // --- Propose Marriage -> Engagement!
  if (k === 'rom:propose') {
    const finBonus = (s.cash || 0) >= 100 ? 0.08 : -0.08;
    const chance = clamp((comp - 38) / 95 + (st.affinity - 20) / 85 + st.dates * 0.07 + finBonus - st.refusals * 0.06, 0.04, 0.94);
    st.lastDay = day;
    if (roll < chance) {
      st.stage = 'engaged';
      fam.engagedId = rec.id;
      fam.engagedDay = day;
      s.court = null;
      st.affinity = clamp(st.affinity + 14, 0, 100);
      bump(12);
      C.nudge?.('mood', 8, 0, 100);
      C.log?.(rec.name + ' accepted your proposal! You are now engaged.', 'life');
      C.wire?.(G.seed.you?.name + ' and ' + rec.name + ' have announced their engagement.', 'The Esopus Courier');
      logChronicle(G, personOf(G, playerId(G))?.dynastyId, G.seed.you?.name + ' became engaged to ' + rec.name + '.', 'engagement', day);
      bus.emit('family:engaged', { spouseId: rec.id, name: rec.name });
      return 'Their eyes brighten and they take your hand. "Yes. Yes, I will marry you. Let us choose a place for the wedding and invite our families."';
    }
    st.refusals++;
    bump(-4);
    return 'They take a careful breath and step back. "I care for you, but I am not ready to say yes. Give us more time before asking that again."';
  }

  // --- Wedding Ceremony -> Married!
  if (k.startsWith('rom:wed:')) {
    const vid = k.split(':')[2] || 'chapel';
    const venue = WEDDING_VENUES.find((v) => v.id === vid) || WEDDING_VENUES[0];
    if ((s.cash || 0) < venue.cost && !opts.free) {
      return 'The ' + venue.name + ' ceremony requires ƒ' + venue.cost + '.';
    }
    if (!opts.free) s.cash = Math.max(0, (s.cash || 0) - venue.cost);
    const res = recordMarriage(G, playerId(G), rec.id, day, venue.name);
    if (!res.ok) return 'The registrar could not record the marriage: ' + res.why;

    st.stage = 'married';
    fam.engagedId = null;
    fam.spouseId = rec.id;
    fam.weddingDay = day;
    fam.weddingVenue = venue.name;
    fam.cohabiting = true; // spouse moves in after the wedding
    fam.divorced = fam.divorced.filter((x) => x !== rec.id);
    s.spouse = { id: rec.id, name: rec.name, day, venue: venue.name };
    s.court = null;
    bump(16);
    C.nudge?.('mood', 12, 0, 100);
    C.nudge?.('approval', 2.0, 0, 100);
    C.log?.('You married ' + rec.name + ' at ' + venue.name + '.', 'life');
    C.wire?.(G.seed.you?.name + ' and ' + rec.name + ' were wed at ' + venue.name + ' before family and friends.', 'The Esopus Courier');

    // Assemble guests from both families for the ceremony scene
    const myFam = familyOf(G, playerId(G));
    const spFam = familyOf(G, rec.id);
    const guests = [
      ...(myFam?.parents || []).filter((x) => x.alive),
      ...(myFam?.siblings || []).filter((x) => x.alive),
      ...(spFam?.parents || []).filter((x) => x.alive),
      ...(spFam?.siblings || []).filter((x) => x.alive),
    ].slice(0, 10);

    const ceremonyData = {
      youName: G.seed.you?.name || 'You',
      spouseName: rec.name,
      spouseId: rec.id,
      venue,
      day,
      year: yearOfDay(G, day),
      guests,
      myDynasty: dynastyOf(G, playerId(G)),
      spDynasty: dynastyOf(G, rec.id),
    };
    bus.emit('family:wedding', ceremonyData);
    if (!opts.headless && typeof document !== 'undefined') {
      try {
        const uiMod = await import('../ui/family_app.js');
        uiMod.showWeddingCeremony?.(G, ceremonyData);
      } catch (e) { console.warn('wedding scene', e); }
    }
    return 'At ' + venue.name + ' (' + venue.desc + '), before ' + (guests.length ? guests.length + ' family guests and friends' : 'witnesses and friends') + ', you and ' + rec.name + ' exchange vows. You are married!';
  }

  // --- Move in together
  if (k === 'rom:movein') {
    fam.cohabiting = true;
    rec.home = fam.homeName || 'Canal House, Esopus';
    C.log?.(rec.name + ' moved into ' + rec.home + ' with you.', 'life');
    return '"Our bags are already by the hall door," ' + rec.name + ' laughs. "Canal House feels like home already."';
  }

  // --- Discuss having kids -> Pregnancy
  if (k === 'rom:kids') {
    const chance = clamp(0.45 + comp / 160 + (traits.warmth - 40) / 200 + ((s.cash || 0) >= 80 ? 0.1 : -0.1), 0.15, 0.94);
    if (roll < chance) {
      const pr = startPregnancy(G, rec.id, day);
      if (pr.ok) {
        return rec.name + ' holds both your hands. "Yes — I want that too. Let us start a family." (Expecting a child around Day ' + pr.pregnancy.dueDay + '.)';
      }
      return 'They smile gently. "' + pr.why + '."';
    }
    return rec.name + ' squeezes your hand. "Not just this week — let us catch our breath and settle the house first, then talk again."';
  }

  if (k === 'rom:expecting') {
    return rec.name + ' smiles warmly. "Doing well. We are counting down the days until Day ' + (fam.pregnancy?.dueDay || day + 10) + '."';
  }

  // --- Adopt a child
  if (k === 'rom:adopt') {
    const ad = adoptPlayerChild(G, { spouseId: rec.id, day });
    if (ad.ok) return 'You and ' + rec.name + ' complete the adoption papers together. Welcome home, ' + ad.child.name + '!';
    return ad.why || 'The adoption registry could not process the papers right now.';
  }

  // --- Married evening together
  if (k === 'rom:evening') {
    if (G.clock) G.clock.minute += 60;
    st.affinity = clamp(st.affinity + 6, 0, 100);
    bump(4);
    C.nudge?.('mood', 5, 0, 100);
    return 'A quiet evening together at Canal House — supper by the lamp, stories of the day, and no reporters at the gate.';
  }

  // --- End courtship / break engagement
  if (k === 'rom:end' || k === 'rom:break_engage') {
    if (fam.engagedId === rec.id) fam.engagedId = null;
    s.court = null;
    st.stage = 'acquaintance';
    st.affinity = Math.max(0, st.affinity - 20);
    bump(-8);
    C.log?.('You and ' + rec.name + ' parted ways.', 'life');
    return 'They nod slowly, their face guarded. "I see. Thank you for telling me plainly."';
  }

  // --- Divorce
  if (k === 'rom:divorce') {
    recordDivorce(G, playerId(G), rec.id, day, 'mutual separation');
    st.stage = 'divorced';
    st.affinity = Math.max(0, st.affinity - 30);
    fam.spouseId = null;
    fam.cohabiting = false;
    fam.pregnancy = null;
    if (!fam.divorced.includes(rec.id)) fam.divorced.push(rec.id);
    s.spouse = null;
    bump(-14);
    C.log?.('You and ' + rec.name + ' divorced.', 'life');
    C.wire?.(G.seed.you?.name + ' and ' + rec.name + ' have finalized their divorce.', 'The Esopus Courier');
    return 'A long, quiet silence settles between you. "Then we will sign the papers with dignity and go our separate ways."';
  }

  // --- Reconcile after divorce
  if (k === 'rom:reconcile') {
    const chance = clamp(0.25 + comp / 150 + rel / 180 + (traits.empathy - 50) / 200, 0.08, 0.85);
    if (roll < chance) {
      st.stage = 'courting';
      st.affinity = Math.max(25, st.affinity + 18);
      fam.divorced = fam.divorced.filter((x) => x !== rec.id);
      bump(8);
      C.log?.('You and ' + rec.name + ' reconciled and began seeing each other again.', 'life');
      logChronicle(G, personOf(G, playerId(G))?.dynastyId, G.seed.you?.name + ' and ' + rec.name + ' reconciled after their separation.', 'romance', day);
      return 'They look down, then back up with softened eyes. "Perhaps we both learned something. One dinner — slowly, this time."';
    }
    st.refusals++;
    return 'They shake their head sadly. "Too much water has gone under the bridge. I wish you well, truly, but no."';
  }

  return '';
}

// ------------------------------------------------------------------ FREE-TEXT INTENT DETECTION

export async function freeTextIntent(G, n, p, text) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return null;
  const rec = resolveTarget(G, n, p);
  if (!rec || !isEligiblePartner(G, n, p)) return null;

  const spId = currentSpouseId(G);
  const fam = famStore(G);
  const st = romanceState(G, rec.id);

  let k = null;
  if (/\b(marry me|will you marry|propose|be my wife|be my husband|get engaged)\b/.test(t)) {
    k = fam.engagedId === rec.id ? 'rom:wed:chapel' : 'rom:propose';
  } else if (/\b(wedding|get married|tie the knot|ceremony|exchange vows)\b/.test(t) && fam.engagedId === rec.id) {
    k = 'rom:wed:chapel';
  } else if (/\b(have kids|have a child|have a baby|start a family|pregnant|children together)\b/.test(t) && spId === rec.id) {
    k = 'rom:kids';
  } else if (/\b(adopt|adoption)\b/.test(t) && spId === rec.id) {
    k = 'rom:adopt';
  } else if (/\b(move in|live together|share a home)\b/.test(t) && spId === rec.id) {
    k = 'rom:movein';
  } else if (/\b(divorce|separate|end our marriage)\b/.test(t) && spId === rec.id) {
    k = 'rom:divorce';
  } else if (/\b(reconcile|get back together|second chance|try again)\b/.test(t) && st.stage === 'divorced') {
    k = 'rom:reconcile';
  } else if (/\b(go on a date|ask you out|have supper|have dinner|dinner with me|date with me|walk in the park)\b/.test(t) && !spId) {
    k = st.stage === 'courting' ? 'rom:date:diner' : 'rom:askout';
  } else if (/\b(beautiful|handsome|lovely|admire you|fond of you|really like you|attractive)\b/.test(t) && !spId) {
    k = 'rom:compliment';
  }

  if (!k) return null;
  const reply = await romanceAct(G, n, p, k);
  return { k, reply };
}

export function eligibleProspects(G, limit = 16) {
  const gen = ensureGenealogy(G);
  const out = [];
  for (const rec of gen.ppl.values()) {
    if (rec.id === playerId(G) || rec.died != null) continue;
    if (!isEligiblePartner(G, rec, rec)) continue;
    if (!isTargetFree(G, rec, rec) && currentSpouseId(G) !== rec.id) continue;
    const comp = compatibilityOf(G, rec.id);
    const st = romanceState(G, rec.id);
    out.push({
      id: rec.id,
      name: rec.name,
      fem: rec.fem,
      age: yearOfDay(G) - rec.born,
      occupation: rec.occupation,
      dynastyName: dynastyOf(G, rec.dynastyId)?.name || '',
      compatibility: comp,
      stage: st.stage,
      affinity: st.affinity,
      dates: st.dates,
    });
  }
  out.sort((a, b) => (b.affinity - a.affinity) || (b.compatibility - a.compatibility));
  return out.slice(0, limit);
}

export function startRomance(G) {
  ensureGenealogy(G);
  famStore(G);
  const api = {
    isCurrentlyMarried: () => isCurrentlyMarried(G),
    currentSpouseId: () => currentSpouseId(G),
    isEligiblePartner: (n, p) => isEligiblePartner(G, n, p),
    compatibilityOf: (id) => compatibilityOf(G, id),
    romanceState: (id) => romanceState(G, id),
    stageHint: (id) => stageHint(G, id),
    romanceChoices: (G2, n, p) => romanceChoices(G2 || G, n, p),
    romanceAct: (G2, n, p, k, opts) => romanceAct(G2 || G, n, p, k, opts),
    freeTextIntent: (G2, n, p, text) => freeTextIntent(G2 || G, n, p, text),
    eligibleProspects: (lim) => eligibleProspects(G, lim),
    DATE_VENUES,
    WEDDING_VENUES,
  };
  G.romance = api;
  if (typeof window !== 'undefined') {
    window.__onu ||= {};
    window.__onu.romance = api;
  }
  return api;
}
