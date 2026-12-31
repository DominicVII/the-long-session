// Guarded adapter layer for JUPITER's genealogy & family APIs (jupiter/family branch).
// Exposes synchronous, null-safe readers for heritableTraits(G, id), familyOf(G, id),
// relationshipOf(G, a, b), and optional ancestors(G, id).
// Never throws when JUPITER's module paths are absent in a base checkout.

const CANDIDATE_MODULES = [
  './family.js',
  './genealogy.js',
  './dynasty.js',
  './houses.js',
  '../engine/family.js',
  '../engine/genealogy.js',
];

const _adapters = {
  heritableTraits: null,
  familyOf: null,
  relationshipOf: null,
  ancestors: null,
};

let _preloaded = false;
let _preloadPromise = null;

export function setFamilyAdapters(fns = {}) {
  if (!fns || typeof fns !== 'object') return;
  if ('heritableTraits' in fns) _adapters.heritableTraits = typeof fns.heritableTraits === 'function' ? fns.heritableTraits : null;
  if ('familyOf' in fns) _adapters.familyOf = typeof fns.familyOf === 'function' ? fns.familyOf : null;
  if ('relationshipOf' in fns) _adapters.relationshipOf = typeof fns.relationshipOf === 'function' ? fns.relationshipOf : null;
  if ('ancestors' in fns) _adapters.ancestors = typeof fns.ancestors === 'function' ? fns.ancestors : null;
}

export function clearFamilyAdapters() {
  _adapters.heritableTraits = null;
  _adapters.familyOf = null;
  _adapters.relationshipOf = null;
  _adapters.ancestors = null;
  _preloaded = false;
  _preloadPromise = null;
}

export function hasFamilyAdapters(G = null) {
  return !!(
    _resolveFn(G, 'heritableTraits') ||
    _resolveFn(G, 'familyOf') ||
    _resolveFn(G, 'relationshipOf') ||
    _resolveFn(G, 'ancestors')
  );
}

function _resolveFn(G, name) {
  if (_adapters[name]) return _adapters[name];
  if (G && typeof G === 'object') {
    const sources = [G.family, G.genealogy, G._familyApi, G.dynasty, G.career?.family];
    for (const src of sources) {
      if (src && typeof src[name] === 'function') return src[name].bind(src);
    }
    if (typeof G[name] === 'function') return G[name].bind(G);
  }
  return null;
}

export async function preloadFamilyAdapters(paths = null) {
  if (_preloaded && !paths) return { ..._adapters };
  const list = Array.isArray(paths)
    ? paths
    : (typeof globalThis !== 'undefined' && globalThis.__ONUM_FAMILY_MODULE__ ? [globalThis.__ONUM_FAMILY_MODULE__] : []);
  if (!list.length) {
    _preloaded = true;
    return { ..._adapters };
  }
  _preloadPromise = (async () => {
    for (const path of list) {
      try {
        const mod = await import(path);
        if (!mod || typeof mod !== 'object') continue;
        if (!_adapters.heritableTraits && typeof mod.heritableTraits === 'function') _adapters.heritableTraits = mod.heritableTraits;
        if (!_adapters.familyOf && typeof mod.familyOf === 'function') _adapters.familyOf = mod.familyOf;
        if (!_adapters.relationshipOf && typeof mod.relationshipOf === 'function') _adapters.relationshipOf = mod.relationshipOf;
        if (!_adapters.ancestors && typeof mod.ancestors === 'function') _adapters.ancestors = mod.ancestors;
      } catch (_) {
        // Optional module absent
      }
    }
    _preloaded = true;
    return { ..._adapters };
  })();
  return _preloadPromise;
}

export function personIdOf(x) {
  if (x == null) return null;
  if (typeof x === 'string' || typeof x === 'number') return String(x);
  if (typeof x === 'object') {
    const raw = x.id ?? x.personId ?? x.citizenId ?? x.p?.id ?? x.name ?? x.p?.name;
    return raw != null ? String(raw) : null;
  }
  return null;
}

export function readHeritableTraits(G, id) {
  const pid = personIdOf(id);
  if (!pid) return null;
  const fn = _resolveFn(G, 'heritableTraits');
  if (!fn) return null;
  try {
    const out = fn(G, pid);
    return out && typeof out === 'object' ? out : null;
  } catch (_) {
    return null;
  }
}

function _normRef(ref) {
  if (ref == null) return null;
  if (typeof ref === 'string' || typeof ref === 'number') return { id: String(ref), name: null, alive: true };
  if (typeof ref === 'object') {
    const id = personIdOf(ref);
    if (!id) return null;
    return {
      ...ref,
      id,
      name: ref.name ?? ref.fullName ?? null,
      alive: ref.alive !== false && ref.dead !== true && !ref.deathYear && !ref.deathDay,
    };
  }
  return null;
}

function _normList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const n = _normRef(item);
    if (n) out.push(n);
  }
  return out;
}

export function readFamilyOf(G, id) {
  const pid = personIdOf(id);
  if (!pid) return null;
  const fn = _resolveFn(G, 'familyOf');
  if (!fn) return null;
  try {
    const raw = fn(G, pid);
    if (!raw || typeof raw !== 'object') return null;
    const mother = _normRef(raw.mother ?? raw.motherId ?? raw.parents?.mother ?? (Array.isArray(raw.parents) ? raw.parents[0] : null));
    const father = _normRef(raw.father ?? raw.fatherId ?? raw.parents?.father ?? (Array.isArray(raw.parents) ? raw.parents[1] : null));
    const spouse = _normRef(raw.spouse ?? raw.spouseId ?? raw.partner ?? raw.partnerId ?? null);
    const children = _normList(raw.children ?? raw.childIds ?? []);
    const siblings = _normList(raw.siblings ?? raw.siblingIds ?? []);
    const inLaws = _normList(raw.inLaws ?? raw.inLawIds ?? []);
    const grandparents = _normList(raw.grandparents ?? raw.grandparentIds ?? []);
    const feuds = Array.isArray(raw.feuds) ? raw.feuds : Array.isArray(raw.rivalHouses) ? raw.rivalHouses : [];
    const recentEvents = Array.isArray(raw.recentEvents) ? raw.recentEvents : Array.isArray(raw.events) ? raw.events : [];
    return {
      ...raw,
      id: pid,
      mother,
      father,
      motherId: mother?.id ?? null,
      fatherId: father?.id ?? null,
      spouse,
      spouseId: spouse?.id ?? null,
      children,
      siblings,
      inLaws,
      grandparents,
      house: raw.house ?? raw.dynasty ?? raw.surname ?? null,
      feuds,
      recentEvents,
    };
  } catch (_) {
    return null;
  }
}

export function readRelationshipOf(G, a, b) {
  const idA = personIdOf(a);
  const idB = personIdOf(b);
  if (!idA || !idB || idA === idB) return null;
  const fn = _resolveFn(G, 'relationshipOf');
  if (fn) {
    try {
      const raw = fn(G, idA, idB);
      if (raw && typeof raw === 'object') {
        return {
          ...raw,
          a: idA,
          b: idB,
          kind: String(raw.kind ?? raw.relation ?? raw.type ?? 'unrelated').toLowerCase(),
          closeness: typeof raw.closeness === 'number' ? raw.closeness : (typeof raw.warmth === 'number' ? raw.warmth : 0),
          feud: !!(raw.feud || raw.hostile || raw.rival),
        };
      }
      if (typeof raw === 'string' && raw) {
        return { a: idA, b: idB, kind: raw.toLowerCase(), closeness: 0, feud: false };
      }
    } catch (_) {
      // Fall through to familyOf inference if relationshipOf threw.
    }
  }
  const famA = readFamilyOf(G, idA);
  if (!famA) return null;
  if (famA.spouseId === idB) return { a: idA, b: idB, kind: 'spouse', closeness: 0.75, feud: false };
  if (famA.motherId === idB || famA.fatherId === idB) return { a: idA, b: idB, kind: 'parent', closeness: 0.7, feud: false };
  if (famA.children.some((c) => c.id === idB)) return { a: idA, b: idB, kind: 'child', closeness: 0.8, feud: false };
  if (famA.siblings.some((s) => s.id === idB)) return { a: idA, b: idB, kind: 'sibling', closeness: 0.55, feud: false };
  if (famA.inLaws.some((x) => x.id === idB)) return { a: idA, b: idB, kind: 'in_law', closeness: 0.2, feud: false };
  if (famA.grandparents.some((g) => g.id === idB)) return { a: idA, b: idB, kind: 'grandparent', closeness: 0.5, feud: false };
  const famB = readFamilyOf(G, idB);
  if (famB && famA.feuds.length && famB.house) {
    const hName = typeof famB.house === 'string' ? famB.house : (famB.house.name ?? famB.house.id);
    if (hName && famA.feuds.some((f) => (typeof f === 'string' ? f : (f.house ?? f.target ?? f.name)) === hName)) {
      return { a: idA, b: idB, kind: 'feud_rival', closeness: -0.7, feud: true };
    }
  }
  return null;
}

export function readAncestors(G, id, depth = 4) {
  const pid = personIdOf(id);
  if (!pid) return null;
  const fn = _resolveFn(G, 'ancestors');
  if (!fn) return null;
  try {
    const raw = fn(G, pid, depth);
    if (!raw) return null;
    if (Array.isArray(raw)) return raw.map(_normRef).filter(Boolean);
    if (typeof raw === 'object' && Array.isArray(raw.list)) return raw.list.map(_normRef).filter(Boolean);
    return null;
  } catch (_) {
    return null;
  }
}

// Standing rule: biological births require a biological mother and father;
// player character (Dominic) is never paired with a man; no other restriction on NPC relationships.
export function canPairWithPlayer(G, candidate) {
  if (!candidate) return false;
  const fem = candidate.fem != null ? !!candidate.fem : !!(candidate.look?.[6] ?? candidate.p?.look?.[6]);
  return fem;
}

export function hasBiologicalParents(family) {
  return !!(family && family.motherId && family.fatherId && family.motherId !== family.fatherId);
}
