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
import { earnedRack, rackStripes } from './ribbons.js';
import { hashStr } from '../util.js';
import { clearForeignService } from '../actors/uniform_service.js';
import { PIN_OF, allMine } from './alma.js';

export const U_NONE = 0, U_NAVY_WHITES = 1, U_NAVY_BLUES = 2, U_NAVY_ENLISTED = 3, U_ARMY = 4, U_ARMY_FATIGUES = 11;
export const UNIFORMS = [
  { k: U_NAVY_WHITES, name: 'Navy Officer Whites', branch: 'navy', officer: true, coat: 0xf5f4ee, trou: 0xf5f4ee, cap: 0xf5f4ee, band: 0x14161c,
    desc: 'Seven-Star Admiral dress whites (Sovereign): 7-star shoulder plates, 7 gold wrist lines, VII ribbon' },
  { k: U_NAVY_BLUES, name: 'Navy Officer Dress Blues', branch: 'navy', officer: true, coat: 0x111a33, trou: 0x111a33, cap: 0xf5f4ee, band: 0x14161c,
    desc: 'Seven-Star Admiral dress blues (Sovereign): 7-star shoulder plates, 7 gold wrist lines, VII ribbon' },
  { k: U_NAVY_ENLISTED, name: 'Navy Dress Blues (enlisted)', branch: 'navy', officer: false, coat: 0x141d38, trou: 0x141d38, cap: 0xf1f0ea, band: 0x14161c,
    desc: 'navy jumper with the flap collar, white hat, ribbons' },
  { k: U_ARMY, name: 'Army Dress Uniform', branch: 'army', officer: false, coat: 0x7f131b, trou: 0x1d1a1c, cap: 0x16151a, band: 0x0e0d10,
    desc: 'crimson ceremonial tunic, high black collar with white trim, gold buttons, dark dress trousers; shoulders and insignia by your earned rank' },
  { k: U_ARMY_FATIGUES, name: 'Army Fatigues', branch: 'army', officer: false, coat: 0x565a38, trou: 0x565a38, cap: 0x565a38, band: 0x565a38,
    desc: 'olive drab field jacket and trousers, chest pockets, dark utility belt, combat boots and patrol cap; subdued rank by your earned rank' },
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
  for (const m of allMine(G)) {
    const pin = PIN_OF[m.k];
    if (pin) { out.add(pin); if (!s.almaMater) s.almaMater = pin; }
  }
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
export function uniformsFor(svc, grad = false) {
  if (!svc?.veteran) return [];
  // one service, one grade: the uniforms of your own branch as you served in it. Commissioned is an officer, and so is
  // anyone who served after graduating from a college (any college, not only the academies); otherwise enlisted.
  const officer = !!svc.officer || !!grad;
  const pick = (k) => UNIFORMS.find((u) => u.k === k);
  if (svc.branch === 'army') return [pick(U_ARMY), pick(U_ARMY_FATIGUES)].filter(Boolean);   // the Army dress is dressed by the earned rank, officer or enlisted
  return (officer ? [pick(U_NAVY_WHITES), pick(U_NAVY_BLUES)] : [pick(U_NAVY_ENLISTED)]).filter(Boolean);
}

// dress a look in a uniform (returns a copy). Eggs: the head of state who served.
export function dressUniform(look, k, eggs = false) {
  const L = (look || []).slice(), U = uniformOf(k);
  if (!U) { L[29] = 0; L[31] = 0; return L; }
  L[29] = U.k; L[31] = eggs ? 1 : 0;
  return clearForeignService(L);
}

// ---------------------------------------------------------------- JAP-83: the Army dressed by earned rank
// look[37] carries the Army rank code the rig reads (rig.js): 1..9 enlisted E-1..E-9, 11..17 officers O-1..O-7,
// 20 the Sovereign / First Consul / Commander-in-Chief. Earned rank only: with no service record a character is a
// Private (1); the CinC code comes only from holding that office, never from a name.
export const ARMY_CINC = 30;   // JAP-83: O-12 King / Sovereign (office only); 11..21 are O-1..O-11
export const armyRankCode = (p) => (!p ? 1 : p.track === 'off' ? 10 + Math.max(1, Math.min(11, p.g | 0)) : Math.max(1, Math.min(9, p.g | 0)));
export function holdsCinC(G, who) {
  if (!who || who === 'you' || who.you) return !!(G?.isHead || G?.career?.s?.office === 'sov');
  return isHeadChar(G, who);
}
// the code for the player: the office first, then their own military record, then Private
export function playerArmyRank(G) {
  if (holdsCinC(G, 'you')) return ARMY_CINC;
  const p = G?.career?.s?.military?.you;
  return p && p.svc === 'army' ? armyRankCode(p) : 1;
}
// the code for an NPC: the office first, then their military record, then what their title/role says, then Private
export function npcArmyRank(G, n) {
  if (holdsCinC(G, n)) return ARMY_CINC;
  const people = G?.career?.s?.military?.people || [];
  const p = n?.milRec || people.find((q) => q.n === n?.name);
  if (p && p.svc === 'army') return armyRankCode(p);
  const t = [n?.title, n?.role, n?.p?.role, n?.p?.bg].filter(Boolean).join(' ');
  if (/general|marshal/i.test(t) && !/attorney general|general counsel/i.test(t)) return 17;
  if (/colonel/i.test(t)) return /lieutenant colonel/i.test(t) ? 15 : 16;
  if (/major/i.test(t)) return 14;
  if (/captain/i.test(t)) return 13;
  if (/lieutenant/i.test(t)) return /second lieutenant/i.test(t) ? 11 : 12;
  if (/sergeant major/i.test(t)) return 9;
  if (/master sergeant/i.test(t)) return 8;
  if (/sergeant first class/i.test(t)) return 7;
  if (/staff sergeant/i.test(t)) return 6;
  if (/sergeant/i.test(t)) return 5;
  if (/corporal/i.test(t)) return /lance/i.test(t) ? 3 : 4;
  return 1;
}
export const stampArmyRank = (look, code) => { const L = look.slice(); L[37] = code; return L; };
export const isArmyUniform = (u) => u === U_ARMY || u === U_ARMY_FATIGUES;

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
let _gradIx = null, _gradN = -1;
function gradOf(G, name) {
  const L = G?.career?.s?.acadService?.students; if (!L || !name) return null;
  if (_gradN !== L.length || !_gradIx || _gradIx.L !== L) { _gradIx = new Map(); _gradIx.L = L; _gradN = L.length; for (const x of L) if (x?.name) _gradIx.set(x.name, x); }
  const x = _gradIx.get(name); return x && x.status !== 'student' ? x : null;
}
export function dressCrowd(G) {
  const list = G?.cast?.list; if (!list) return 0;
  const formal = formalOccasion(G);
  let n = 0;
  for (const p of list) {
    if (!p || !Array.isArray(p.look) || p.mil || p.dressLock) continue;
    if (isArmyUniform(p.look[29] | 0)) { const code = npcArmyRank(G, p); if ((p.look[37] | 0) !== code) { p.look = stampArmyRank(p.look, code); rebuild(p); } }   // a watch on duty or a marcher is already dressed by its record
    const enrolled = G.military?.formalLook(p);   // an enrolled citizen dresses by their own track, never the other
    if (enrolled) {
      const rackKey = formal ? JSON.stringify(enrolled[32] || []) : '';
      if (formal && !p._regCiv) { p._regCiv = p.look; p.look = enrolled; p._regRackKey = rackKey; rebuild(p); n++; }
      else if (formal && p._regCiv && p._regRackKey !== rackKey) { p.look = enrolled; p._regRackKey = rackKey; rebuild(p); n++; }
      else if (!formal && p._regCiv) { p.look = p._regCiv; p._regCiv = null; p._regRackKey = null; rebuild(p); }
      continue;
    }
    // an academy graduate dresses as the life they chose: in the service or teaching, in uniform every day; in Congress or civil life, their own clothes, the uniform for the occasions
    const grad = gradOf(G, p.name || p.p?.name);
    if (grad) {
      const daily = grad.path && (grad.path.k === 'career' || ((grad.path.k === 'instructor' || grad.path.k === 'ta') && grad.path.mil !== false)),   // teaching at a civil college, their own clothes
         want = formal || daily;
      if (want && !p._regCiv) { const svc = { veteran: true, branch: grad.acad === 'naval' ? 'navy' : 'army', officer: true }; p._regCiv = p.look; p.look = dressUniform(p.look, ceremonialUniform(svc, false), false); p.look[32] = rackStripes(earnedRack(G, grad.name, svc)); rebuild(p); n++; }
      else if (!want && p._regCiv) { p.look = p._regCiv; p._regCiv = null; rebuild(p); }
      continue;
    }
    if (formal) {
      const svc = npcService(p);
      if (svc.veteran && !p._regCiv) {
        const eggs = isHeadChar(G, p);
        p._regCiv = p.look; p.look = dressUniform(p.look, ceremonialUniform(svc, eggs), eggs); p.look[32] = rackStripes(earnedRack(G, p.name || p.p?.name, svc)); rebuild(p); n++;   // only what their record shows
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

export function regaliaAcademicHonors(G) {
  const ad = G?.career?.s?.almaDepth;
  if (!ad) return { degrees: [], commissions: [], distinguished: false };
  const degrees = Object.values(ad.degrees || {});
  const commissions = Object.values(ad.commissions || {});
  const distinguished = degrees.some((d) => d.distinguishedGraduate) || commissions.some((c) => c.distinguished);
  return { degrees, commissions, distinguished };
}
