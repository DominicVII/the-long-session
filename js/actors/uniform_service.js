// One service per figure. Every player and NPC figure is resolved here before either the sculpted or the realistic
// body draws it. The saved look is never mutated, so taking a uniform off restores the clothes underneath.
export const SERVICE_CODES = { army: 1, navy: 2, air: 3, marine: 4 };
const NAMES = { 1: 'army', 2: 'navy', 3: 'air', 4: 'marine' };
const BY_UNIFORM = { 1: 'navy', 2: 'navy', 3: 'navy', 4: 'army', 7: 'army', 8: 'army', 11: 'army' };

export const SERVICE_CLOTH = {
  army:   { coat: 0x565a38, greatcoat: 0x3d4147, band: 0x7a1f2b, tie: 0x2b2a1e, top: null,     known: [0x2f3527, 0x565a38, 0x5d5c3e, 0x3d4147, 0x7a1a24, 0x7f131b] },
  navy:   { coat: 0x14213d, greatcoat: 0x0f1830, band: 0x0b1020, tie: 0x101014, top: 0xf2f0ea, known: [0x14213d, 0x0f1830, 0x111a33, 0x141d38, 0xeeece4] },
  air:    { coat: 0x4b5a6e, greatcoat: 0x3a4555, band: 0x161a22, tie: 0x1d2a3e, top: null,     known: [0x4b5a6e, 0x3a4555] },
  marine: { coat: 0x594b36, greatcoat: 0x3e382c, band: 0x5c1a20, tie: 0x3e2a20, top: null,     known: [0x594b36, 0x3e382c] },
};
const BANDS = { army: [0x7a1f2b], navy: [0x0b1020], air: [0x161a22], marine: [0x5c1a20] };
const PINS = { 1: ['army'], 2: ['navy', 'marine'] };

export const SERVICE_MARKS = { filter: null };

export function uniformService(uniform, svc = 0) {
  const u = uniform | 0;
  if (u === 5 || u === 6 || u === 9) return null;
  return BY_UNIFORM[u] || NAMES[Math.floor((svc | 0) / 10)] || null;
}
export const packedService = (l) => uniformService(l?.[29], l?.[33]);

const foreign = (service, table) => (color) => color != null && !table(service).includes(color)
  && Object.keys(SERVICE_CLOTH).some((s) => s !== service && table(s).includes(color));

// Resolve a decoded look in place: the garment selected decides the service, and nothing of another service remains.
export function resolveServiceLook(L) {
  const u = L.uniform | 0;
  if (u === 5 || u === 6 || u === 9) {
    L.svc = 0; L.armyRank = 0; L.unit = null; L.service = null;
    return L;
  }
  const service = uniformService(u, L.svc);
  L.service = service;
  if (!service) { L.svc = 0; return L; }
  const code = SERVICE_CODES[service], S = SERVICE_CLOTH[service];
  if (Math.floor((L.svc | 0) / 10) !== code) L.svc = 0;
  if (service !== 'army') L.armyRank = 0;
  if (PINS[L.instPin | 0] && !PINS[L.instPin | 0].includes(service)) L.instPin = 0;
  if (L.unit && SERVICE_MARKS.filter) L.unit = SERVICE_MARKS.filter(L.unit, service);

  if (!BY_UNIFORM[u]) {
    const coat = u === 10 ? S.greatcoat : S.coat;
    const isForeignCloth = foreign(service, (s) => SERVICE_CLOTH[s].known);
    if (isForeignCloth(L.suit)) L.suit = coat;
    if (isForeignCloth(L.trou)) L.trou = S.coat;
    if (L.hatC === 0xf2f0ea && service !== 'navy') L.hatC = coat;
    if (foreign(service, (s) => BANDS[s])(L.hatBand)) L.hatBand = S.band;
  }
  return L;
}

// The shirt under each service's collar and cuffs. Navy keeps its white shirt; the Air Service its own pale blue one;
// the Army and the Marines wear a collar and cuffs of their own tunic cloth.
export function serviceShirt(service, coat) {
  if (service === 'navy') return 0xf4f3ee;
  if (service === 'air') return 0xdde4ec;
  return coat;
}

// Put a packed look (a copy) into one service's working dress.
export function serviceLook(look, service, code = 1) {
  const L = look.slice(), S = SERVICE_CLOTH[service];
  L[29] = 0;
  L[1] = S.coat; L[20] = S.coat;
  L[2] = serviceShirt(service, S.coat);
  L[33] = SERVICE_CODES[service] * 10 + code;
  if (L[6]) L[19] = 2; else L[11] = 1;
  if (service !== 'army') L[37] = 0;
  L[39] = null;
  if (L[22] === 1) { L[23] = S.band; L[24] = S.top ?? S.coat; }
  return L;
}

// Remove from a packed copy the stored layers that do not belong to the service it now wears (after a wardrobe choice).
export function clearForeignService(L) {
  const u = L[29] | 0, service = packedService(L);
  if (u === 5 || u === 6 || u === 9) { L[33] = 0; L[37] = 0; L[39] = null; return L; }
  if (!service) return L;
  const k = Math.floor((L[33] | 0) / 10);
  if (L[33] && k !== SERVICE_CODES[service]) { L[33] = 0; L[39] = null; }
  if (service !== 'army' && L.length > 37) L[37] = 0;
  if (L[39] && SERVICE_MARKS.filter) L[39] = SERVICE_MARKS.filter(L[39], service);
  return L;
}

// Remove persistent attachments sewn onto a figure whose clothing no longer matches them.
export function clearRigServiceMarks(rig) {
  if (!rig) return;
  for (const m of rig._chev || []) m.parent?.remove(m);
  rig._chev = null; rig._chevKey = null;
  const n = rig._svcOwner;
  if (n?._svcDress && n._svcDress.service !== (rig.look?.service || null)) {
    for (const o of n._svcDress.objs) o.parent?.remove(o);
    n._svcDress = null;
  }
}
