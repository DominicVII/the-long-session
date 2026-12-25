// Energy and fitness, one rule for everyone who has a body: the player, and (through the same functions) any
// athlete or citizen whose day the world keeps.
//   energy  0..cap   spent by the waking hours and by exertion, given back by sleep, food and coffee
//   fitness 0..1     built slowly by exertion (running, drill, workouts, a match), lost slowly to idle days
//   cap     70 + 60 * fitness: a fit body has more to spend before it is tired
// What it does: below a third of the cap a person runs slower and recovers their wind slower; empty, they cannot
// sprint at all. A fitter person tires later and recovers faster. Nothing is random: it is all what they did.

export const capOf = (fitness = 0.3) => Math.round(70 + 60 * Math.max(0, Math.min(1, fitness)));
export const COFFEE = 22;   // a cup: quick, and it wears off as the day spends it like any other
export const MEAL = 14;

// a body record { energy, fitness, lastDay } kept on whatever owns it
export function bodyOf(holder) {
  const b = (holder.body_ ||= { energy: null, fitness: 0.3, lastDay: null, coffees: 0 });
  if (b.energy == null) b.energy = capOf(b.fitness);
  return b;
}
// spend or regain; exertion 0 (at rest) .. 1 (flat out). minutes: game minutes passed
export function spend(b, minutes, exertion = 0) {
  const cap = capOf(b.fitness);
  const awake = minutes * (100 / (16 * 60));                 // a waking day spends one full bar
  const work = minutes * exertion * (1.4 - 0.6 * b.fitness);  // a fit body spends less on the same work
  b.energy = Math.max(0, Math.min(cap, b.energy - awake - work));
  if (exertion > 0.2) b.fitness = Math.min(1, b.fitness + minutes * exertion * 0.00012);   // effort builds the body
  return b.energy;
}
export const gain = (b, n) => { b.energy = Math.min(capOf(b.fitness), b.energy + n); return b.energy; };
export function sleep(b, day) {
  // a night's sleep fills the bar; a day with no effort at all costs a little fitness
  if (b.lastDay != null && day > b.lastDay && !b.worked) b.fitness = Math.max(0, b.fitness - 0.004 * (day - b.lastDay));
  b.lastDay = day; b.worked = false; b.coffees = 0; b.energy = capOf(b.fitness);
}
// how hard a person can go right now, 0.45..1: what an athlete, a cadet or the player has left in them
export const vigour = (b) => { const f = b.energy / capOf(b.fitness); return f >= 0.33 ? 1 : 0.45 + 0.55 * (f / 0.33); };

// ------------------------------------------------------------------ the player
export function startEnergy(G) {
  if (G._energy) return G._energy;
  let lastMin = null;
  const me = () => (G.career?.s ? bodyOf(G.career.s) : null);
  const api = G._energy = {
    me,
    coffee() {
      const b = me(); if (!b) return 'No coffee now.';
      if (b.coffees >= 4) return 'Your hands are shaking already. No more coffee today.';
      b.coffees++; gain(b, COFFEE - (b.coffees - 1) * 4);
      return 'Coffee, black and hot. You feel it.';
    },
    meal() { const b = me(); if (b) gain(b, MEAL); },
    workout(minutes = 45) { const b = me(); if (!b) return; spend(b, minutes, 0.9); b.worked = true; },
    tick() {
      const s = G.career?.s, b = me(); if (!s || !b || !G.clock) return;
      const m = s.day * 1440 + (G.clock.minute % 1440);
      if (lastMin == null) { lastMin = m; return; }
      const dm = m - lastMin; lastMin = m;
      if (b.lastDay == null) b.lastDay = s.day;
      if (s.day > b.lastDay) { sleep(b, s.day); return; }   // a new morning: slept, the bar is full
      if (dm <= 0 || dm > 600) return;
      const P = G.player, pc = P?.ctl || P?.controller || P;
      const sprinting = !!(pc && pc.sprintHeld > 0.2);
      const ex = sprinting ? 1 : (P?.state === 'walk' && (P?.speed ?? 0) > 2.2 ? 0.35 : 0);
      if (ex > 0.2) b.worked = true;
      spend(b, dm, ex);
      // tiredness reaches the legs: low energy slows a run and the wind comes back slower
      if (pc && 'stamina' in pc) { const v = vigour(b); if (b.energy <= 0.5) pc.stamina = Math.min(pc.stamina, 0.04); else if (v < 1) pc.stamina = Math.min(pc.stamina, v); }
    },
  };
  return api;
}
