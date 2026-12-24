// The athletes and the coaches. Every player on a field is a named citizen with talents of their own, and every side has
// a coaching staff that remembers what has been working against it and changes the plan. Plays are decided from these,
// from where people are standing and from the flight of the ball: nothing picks a score or a winner beforehand.
import { rng } from '../util.js';

const cache = new Map();
// speed, power, accuracy, hands, defence, game sense, eye and reflexes, each 0 to 1 and most near the middle
export function athlete(name) {
  let a = cache.get(name);
  if (!a) {
    const r = rng('athlete:' + name), one = () => 0.15 + 0.7 * (r() + r()) / 2 + (r() - 0.5) * 0.2;
    a = { spd: one(), pow: one(), acc: one(), hands: one(), def: one(), iq: one(), eye: one(), reflex: one() };
    cache.set(name, a);
  }
  return a;
}
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(2 * Math.PI * r());

// one unit's play-caller: keeps a fading memory of how each call has paid and how often it has been seen
export class Brain {
  // bias: this staff's own playbook, the calls it likes and the ones it seldom touches
  constructor(seed = '') { const r = rng('playbook:' + seed); this.bias = {}; for (const k of Object.keys(PLAN)) this.bias[k] = 0.45 + r() * r() * 2.2; this.v = {}; this.used = {}; this.total = 0; this.last = null; this.note = null; }
  choose(r, priors) {
    const keys = Object.keys(priors), w = keys.map((k) => priors[k] * (this.bias[k] || 1) * Math.exp(Math.max(-1.6, Math.min(1.6, this.v[k] || 0))));
    let roll = r() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < keys.length - 1 && (roll -= w[i]) > 0) i++;
    // the staff's favourite, when it changes, is news
    const top = keys.reduce((a, k) => ((this.v[k] || 0) > (this.v[a] || 0) ? k : a), keys[0]);
    if ((this.v[top] || 0) > 0.3 && top !== this.last) { if (this.last !== null) this.note = top; this.last = top; }
    return keys[i];
  }
  learn(k, reward) { this.v[k] = (this.v[k] || 0) * 0.7 + Math.max(-1.5, Math.min(1.5, reward)) * 0.45; }
  seen(k) { for (const key of Object.keys(this.used)) this.used[key] *= 0.85; this.total = this.total * 0.85 + 1; this.used[k] = (this.used[k] || 0) + 1; }
  share(k) { return this.total ? (this.used[k] || 0) / this.total : 0; }
  takeNote() { const n = this.note; this.note = null; return n; }
}
export const coaches = (names = ['home', 'away']) => names.map((n) => ({ off: new Brain(n + ':off'), def: new Brain(n + ':def') }));
export const PLAN = {
  inside: 'pounding it up the middle', outside: 'running to the edges', short: 'working the short passing game', deep: 'taking shots downfield',
  base: 'sitting in the base defence', blitz: 'bringing the blitz', stuff: 'stacking the box', shell: 'dropping two deep',
  drive: 'attacking the rim', post: 'feeding the post', three: 'hunting the three', pickroll: 'running the pick and roll',
  man: 'playing man to man', press: 'pressing up', zone: 'going zone', double: 'doubling the hot hand',
  rush: 'attacking off the rush', cycle: 'cycling down low', point: 'shooting from the point', forecheck: 'forechecking hard', trap: 'trapping the neutral zone', collapse: 'collapsing on the net',
  fast: 'leading with the fastball', break: 'leaning on the breaking ball', change: 'taking speed off',
};
