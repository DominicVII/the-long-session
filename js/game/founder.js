// The founder: the First Consul of the nation's history, whose bronze stands in the Capitol's Statuary Corridor and on
// the parade grounds of both military schools, and whose likeness hangs wherever the nation honours its founding.
//
// In the world as the founder left it (the bundled world, carried on in its own saves), the founder is the player, and
// every likeness of the First Consul is drawn from the player's own look as it is now. In a new career the founder is
// history. The name is the bundled world's own record of its founder (G.baseSeed.you.name), never written here. The
// likeness and honours below are as the founder stood when the world was handed on: the face and figure, the suit and
// shirt, the golden laurel, the Navy Officer Dress Blues of a Seven-Star Admiral with the Commander-in-Chief's regalia,
// and the Naval Academy pin of their alma mater. Nothing else of theirs comes with it: no bills, no seats, no party, no
// fortune. Whoever holds an office in a new world (its President, Leader, Consul or Sovereign) is that world's own.
//
// The look array follows the rig (actors/rig.js): [22] headgear (9 the golden laurel), [29] uniform (2 Navy Officer Dress
// Blues), [30] institution pin (2 the Naval Academy), [31] the Commander-in-Chief's regalia.
export const FOUNDER = Object.freeze({
  look: Object.freeze([12619364, 2042436, 15263970, 4863784, 1.96, 1.07, 0, 6, 0, 4008472, 0, 2, 1.04, 0.96, 1.05, 1.08, 0.96, 0.96, 0.161, 0,
    null, null, 9, null, null, null, null, null, null, 2, 2, 1, null, null, null, 0]),
  tie: 0x6b3fa0,
  service: Object.freeze({ veteran: true, branch: 'navy', officer: true }),
  alma: 'naval',
  honours: Object.freeze(['Seven-Star Admiral', 'Commander-in-Chief', 'the golden laurel', 'the Naval Academy']),
});

// is this the founder's own world (the bundled one), where the player is the founder?
export const isFounderWorld = (seed) => !seed?.from?.fresh;

// the founder's likeness for a world, before any career is loaded (the Capitol bronze at boot)
export function founderLookOf(seed) {
  if (isFounderWorld(seed)) return Array.isArray(seed?.you?.look) ? seed.you.look : FOUNDER.look.slice();
  return FOUNDER.look.slice();
}

// the First Consul: { name, look, tie, player (the player is the founder), honours, service, alma }. The founder's rank
// and service were granted when the world was founded, so they stand in every world, the founder's own included
export function founderOf(G) {
  const seed = G?.seed || {}, s = G?.career?.s;
  if (isFounderWorld(seed)) {
    let look = (Array.isArray(s?.look) && s.look.length ? s.look : null) || seed.you?.look || null;
    try { if (look && G.dressNow) look = G.dressNow(look) || look; } catch (e) { /* the look as saved */ }
    return { name: seed.you?.name || '', look, tie: s?.tie ?? FOUNDER.tie, player: true, honours: FOUNDER.honours, service: FOUNDER.service, alma: FOUNDER.alma };
  }
  const name = seed.founder?.name || G?.baseSeed?.you?.name || '';
  return { name, look: FOUNDER.look.slice(), tie: FOUNDER.tie, player: false, honours: FOUNDER.honours, service: FOUNDER.service, alma: FOUNDER.alma };
}

// the founder as a sitter for the portrait studio (render/portraitstudio.js)
export function founderSitter(G) {
  const f = founderOf(G);
  return f.look ? { id: f.player ? 'you' : 'founder', name: f.name, look: f.look, tie: f.tie } : null;
}
