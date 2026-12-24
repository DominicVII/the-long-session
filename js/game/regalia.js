// Military dress and institution pins: who served, in which branch, what they studied, and what they may put on.
// One set of rules for every character, player or not: a private citizen, a Member of Congress, a Senator, a Cabinet
// officer or whoever holds the head of state's office. A veteran may wear their branch's dress uniform; a graduate of a
// college or academy may wear its lapel pin; and a head of state who served wears the Commander-in-Chief's regalia
// (gold "scrambled eggs" on the cap's visor, gold shoulder boards) with their uniform, which pairs with the golden laurel.
//
// The choice rides in the look array, so it is saved with the look and drawn by the rig wherever the figure is drawn:
//   look[29] uniform: 0/absent civilian clothes, 1 Navy Officer Whites, 2 Navy Officer Dress Blues,
//                     3 Enlisted / Veteran Navy Dress Blues, 4 Army Dress Uniform
//   look[30] institution pin: 0/absent none, 1 Military College, 2 Naval Academy, 3 the University / civilian college
//   look[31] Commander-in-Chief regalia (set when dressed, never chosen by hand)
import { hashStr } from '../util.js';

export const U_NONE = 0, U_NAVY_WHITES = 1, U_NAVY_BLUES = 2, U_NAVY_ENLISTED = 3, U_ARMY = 4;
export const UNIFORMS = [
  { k: U_NAVY_WHITES, name: 'Navy Officer Whites', branch: 'navy', officer: true, coat: 0xf5f4ee, trou: 0xf5f4ee, cap: 0xf5f4ee, band: 0x14161c,
    desc: 'Seven-Star Admiral dress whites (Sovereign): 7-star shoulder plates, 7 gold wrist lines, VII ribbon' },
  { k: U_NAVY_BLUES, name: 'Navy Officer Dress Blues', branch: 'navy', officer: true, coat: 0x111a33, trou: 0x111a33, cap: 0xf5f4ee, band: 0x14161c,
    desc: 'Seven-Star Admiral dress blues (Sovereign): 7-star shoulder plates, 7 gold wrist lines, VII ribbon' },
  { k: U_NAVY_ENLISTED, name: 'Navy Dress Blues (enlisted)', branch: 'navy', officer: false, coat: 0x141d38, trou: 0x141d38, cap: 0xf1f0ea, band: 0x14161c,
    desc: 'navy jumper with the flap collar, white hat, ribbons' },
  { k: U_ARMY, name: 'Army Dress Uniform', branch: 'army', officer: true, coat: 0x2b3148, trou: 0x6f7a92, cap: 0x2b3148, band: 0x1b1e2a,
    desc: 'Seven-Star General Army dress (Sovereign): 7-star shoulder plates, 7 gold wrist lines, VII ribbon' },
];
export const uniformOf = (k) => UNIFORMS.find((u) => u.k === k) || null;
export const PINS = [
  { k: 1, id: 'college', name: 'Military College pin', field: 0x7a1f2b, heart: 0xc9a14a },
  { k: 2, id: 'naval', name: 'Naval Academy pin', field: 0x14213d, heart: 0xc9a14a },
  { k: 3, id: 'university', name: 'University pin', field: 0x1f4a3a, heart: 0xe8e2d0 },
];
export const pinOf = (k) => PINS.find((p) => p.k === k) || null;

const NAVY = /\bnavy\b|\bnaval\b|sailor|seaman|midshipm|fleet|submarin|destroyer|carrier/i;
const ARMY = /\barmy\b|soldier|infantry|artillery|cavalry|military college|cadet|\bregiment/i;
const SERVED = /veteran|decorated|served (in|with|aboard)|\bservice in\b|discharged|commissioned|lieutenant|captain|colonel|commodore|admiral|sergeant|general\b|major\b/i;

// what a record says of someone's service: { veteran, branch: 'navy' | 'army' | null, officer }
export function serviceFromText(text) {
  const t = String(text || '');
  const navy = NAVY.test(t), army = ARMY.test(t), vet = SERVED.test(t) || navy || army;
  return { veteran: vet, branch: navy ? 'navy' : army ? 'army' : null, officer: /officer|lieutenant|captain|colonel|commodore|admiral|major\b|general\b|commissioned/i.test(t) };
}

// the player character's service record, kept in the save (s.service = { branch, officer, veteran, src })
export function playerService(G) {
  const s = G?.career?.s; if (!s) return { veteran: true, branch: 'navy', officer: true };
  if (s.service && s.service.branch) return s.service;
  const you = G.seed?.you || {};
  const text = [you.bg, you.role, you.bio, s.bio].filter(Boolean).join(' ');   // the character's own record, not the news of the day
  const f = serviceFromText(text);
  // no branch on record: a veteran (the player has said so) is taken as Navy, so the Navy uniforms are theirs to wear
  s.service = { veteran: true, branch: f.branch || 'navy', officer: true, src: f.branch ? 'record' : 'default' };
  return s.service;
}

// an NPC's service record, from what their person record says (background, role, title)
export function npcService(n) {
  if (!n) return { veteran: false, branch: null };
  if (n.service) return n.service;
  const p = n.p || {};
  const text = [p.bg, p.role, n.role, n.title, p.lines?.bio, n.id && String(n.id).startsWith('college:') ? 'military college' : ''].filter(Boolean).join(' ');
  const f = serviceFromText(text);
  if (f.veteran && !f.branch) f.branch = hashStr('svc' + (n.name || p.name || '')) % 2 ? 'navy' : 'army';
  n.service = f;
  return f;
}

// the institutions a character graduated from: pins they may wear
export function playerAlumni(G) {
  const s = G?.career?.s; if (!s) return [];
  const svc = playerService(G);
  const out = new Set(Array.isArray(s.alumni) ? s.alumni : []);
  // the school you named (alma.js) is the record: its pin is yours, and it is your alma mater
  { const a = G.seed?.you?.alma, k = a && (typeof a === 'string' ? a : a.k), pin = { college: 1, naval: 2, grantham: 3, provincial: 3 }[k]; if (pin) { out.add(pin); s.almaMater = pin; } }
  if (s.almaMater) out.add(s.almaMater);
  const c = s.college;
  if (c && (c.sat || c.lessons?.length || c.course?.runs || c.scholar)) out.add(1);
  const N = c?.naval || s.naval;
  if (N && (N.sat || N.scholar || N.lessons?.length)) out.add(2);
  if (svc.veteran && svc.branch === 'navy') out.add(2);
  if (svc.veteran && svc.branch === 'army') out.add(1);
  const text = [G.seed?.you?.bg, s.bio].filter(Boolean).join(' ');
  if (/naval academy/i.test(text)) out.add(2);
  if (/military college/i.test(text)) out.add(1);
  if (/universit|college of|law school/i.test(text)) out.add(3);
  if (!out.size) out.add(3);
  if (!s.almaMater) {
    s.almaMater = (svc.veteran && svc.branch === 'navy') ? 2 : (out.has(2) ? 2 : out.has(1) ? 1 : 3);
  }
  s.alumni = [...out];
  return s.alumni;
}
export function setPlayerAlmaMater(G, k) {
  const s = G?.career?.s; if (!s || ![1, 2, 3].includes(k)) return;
  s.almaMater = k;
  const al = new Set(playerAlumni(G));
  al.add(k);
  s.alumni = [...al];
  return k;
}
export function npcAlumni(n) {
  const p = n?.p || {}, t = [p.bg, p.role, n?.title, n?.id].filter(Boolean).join(' ');
  const out = [];
  if (/naval academy|midshipm/i.test(t)) out.push(2);
  if (/military college|cadet/i.test(t)) out.push(1);
  if (/schoolteacher|economist|lawyer|physician|professor|universit|clerk/i.test(t)) out.push(3);
  return out;
}

// is this character the head of state? (player: G.isHead; anyone else: named as the head in the record)
export function canCommandAcademy(G) { return !!G?.isHead; }
export function isHeadChar(G, who) {
  if (!who || who === 'you' || who.you) return !!G?.isHead;
  const s = G?.career?.s || {}, nm = String(who.name || who.p?.name || '').toLowerCase();
  return !!nm && [s.headName, G?.seed?.nation?.head, G?.seed?.head?.name].some((h) => h && String(h).toLowerCase() === nm);
}

// the uniforms a veteran of this branch may wear (officers get the officer's dress; everyone who served gets the enlisted blues)
export function uniformsFor(svc) {
  if (!svc?.veteran) return [];
  // every veteran may wear any of the dress uniforms kept for those who served; their own branch's comes first
  return svc.branch === 'army' ? [UNIFORMS[3], UNIFORMS[0], UNIFORMS[1], UNIFORMS[2]] : UNIFORMS.slice();
}

// dress a look in a uniform (returns a copy). Eggs: the head of state who served.
export function dressUniform(look, k, eggs = false) {
  const L = (look || []).slice(), U = uniformOf(k);
  if (!U) { L[29] = 0; L[31] = 0; return L; }
  L[29] = U.k; L[31] = eggs ? 1 : 0;
  return L;
}

// the ceremonial uniform a veteran NPC wears to a formal occasion
export function ceremonialUniform(svc, eggs = false) {
  if (!svc?.veteran) return 0;
  if (svc.branch === 'army') return U_ARMY;
  return svc.officer || eggs ? U_NAVY_WHITES : U_NAVY_ENLISTED;
}

// a formal occasion under way: a ball, a parade, a state address, a ceremony, a graduation, a formal dinner
const FORMAL = /ball\b|parade|state of the union|address|ceremon|graduation|commission|inaugurat|investiture|reception|gala|salute|review of the|formal|dinner/i;
export function formalOccasion(G) {
  const s = G?.career?.s; if (!s) return null;
  const gs = Array.isArray(s.gatherings) ? s.gatherings : [];
  const g = gs.find((x) => x && x.state === 'on' && FORMAL.test(String(x.kind || '') + ' ' + String(x.title || '')));
  if (g) return g.title || g.kind;
  if (G.ceremony || G.parade || G.formalEvent) return String(G.ceremony?.title || G.parade?.title || G.formalEvent?.title || 'a formal occasion');
  return null;
}

// veteran NPCs dress for the occasion: their branch uniform and ribbon rack while it lasts, their own clothes after
export function dressCrowd(G) {
  const list = G?.cast?.list; if (!list) return 0;
  const formal = formalOccasion(G);
  let n = 0;
  for (const p of list) {
    if (!p || !Array.isArray(p.look) || p.mil || p.dressLock) continue;   // a watch on duty or a marcher is already dressed by its record
    const enrolled = G.military?.formalLook(p);   // an enrolled citizen dresses by their own track, never the other
    if (enrolled) {
      if (formal && !p._regCiv) { p._regCiv = p.look; p.look = enrolled; rebuild(p); n++; } else if (!formal && p._regCiv) { p.look = p._regCiv; p._regCiv = null; rebuild(p); }
      continue;
    }
    if (formal) {
      const svc = npcService(p);
      if (svc.veteran && !p._regCiv) {
        const eggs = isHeadChar(G, p);
        p._regCiv = p.look; p.look = dressUniform(p.look, ceremonialUniform(svc, eggs), eggs); rebuild(p); n++;
      }
      if (!p.look[30]) { const a = npcAlumni(p); if (a.length && !p._regCiv) { p._regCiv = p.look; p.look = p.look.slice(); p.look[30] = a[0]; rebuild(p); } }
    } else if (p._regCiv) { p.look = p._regCiv; p._regCiv = null; rebuild(p); }
  }
  return n;
}
function rebuild(p) {
  try {
    if (!p.rig) { if (p.geos) for (let i = 0; i < p.geos.length; i++) { p.geos[i]?.dispose?.(); p.geos[i] = null; } return; }
    for (let i = 0; i < (p.geos || []).length; i++) { if (p.geos[i] && p.geos[i] !== p.rig.mesh.geometry) p.geos[i].dispose?.(); p.geos[i] = null; }
    p.rig.mesh.geometry = null; p.lvl = -1;
    const l = 2; p.setLevel?.(l);
  } catch (e) { console.warn('regalia rebuild', e); }
}

// start the module: the player's record, and the crowd's ceremonial dress checked as the day goes on
export function startRegalia(G) {
  try { playerService(G); playerAlumni(G); } catch (e) { console.warn('regalia', e); }
  { const s = G?.career?.s; const svc = playerService(G); playerAlumni(G); if (s && svc.veteran && svc.branch === 'navy' && !s.almaChosen && Array.isArray(s.look) && (!s.look[30] || s.look[30] === 1)) { s.almaMater = 2; s.look[30] = 2; } }
  G.regalia = { service: () => playerService(G), alumni: () => playerAlumni(G), setAlmaMater: (k) => setPlayerAlmaMater(G, k), uniforms: UNIFORMS, pins: PINS, dressCrowd: () => dressCrowd(G), formal: () => formalOccasion(G), canCommandAcademy: () => canCommandAcademy(G), sovereignRank: (branch) => branch === 'army' ? 'Seven-Star General of the Armies (VII)' : 'Seven-Star Admiral of the Fleet (VII)' };
  let last = 0;
  const tick = () => { const now = performance.now(); if (now - last > 4000) { last = now; try { dressCrowd(G); } catch (e) { } } requestAnimationFrame(tick); };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(tick);
}
