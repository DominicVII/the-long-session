// Courting, as the original had it: you may ask someone who is free to supper, and keep asking if they say yes.
// A courtship takes time and warmth; after some days of it, and only if they are fond of you, you may ask the
// question. They answer by their own lights. Nobody is obliged, and nobody is won by a button: a refusal is a
// refusal, and they remember being asked.
import { rng, clamp } from '../util.js';

export const married = (G) => !!(G.career.s.spouse || G.seed.you?.kin?.spouse);
export const free = (p) => !!p && !!p.kin && !p.kin.spouse && (p.kin.age ?? 30) >= 21;

export function courtChoices(G, n, p) {
  const s = G.career.s, C = G.career; if (!p || n.id == null || married(G) || !free(p) || n.role === 'guard') return [];
  const rel = C.rel(n.id)?.[0] ?? 0, c = s.court;
  if (c?.id === n.id) {
    const out = [];
    if (c.last !== s.day) out.push({ t: 'Supper this evening, the two of us?', k: 'date' });
    if (s.day - c.since >= 2 && rel >= 36 && (s.asked['propose:' + n.id] ?? -99) < s.day - 14) out.push({ t: 'Will you marry me?', k: 'propose' });
    out.push({ t: 'I think we should stop seeing each other.', k: 'unwoo' });
    return out;
  }
  if (rel >= 15 && (s.asked['woo:' + n.id] ?? -99) < s.day - 7) return [{ t: 'Would you have supper with me one evening?', k: 'woo' }];
  return [];
}

export function courtAct(G, n, p, k) {
  const C = G.career, s = C.s, rel = C.rel(n.id)?.[0] ?? 0, tr = p.traits || {}, r = rng(k + ':' + n.id + ':' + s.day)();
  if (k === 'woo') {
    s.asked['woo:' + n.id] = s.day;
    const o = clamp(0.15 + (rel - 15) / 80 + ((tr.warmth ?? tr.openness ?? 50) - 50) / 200, 0.05, 0.85);
    if (r < o) { s.court = { id: n.id, name: n.name, since: s.day, last: null, dates: 0 }; C.bumpRel(n.id, 3); C.log(`You are courting ${n.name}.`, 'life'); return 'I would like that. Not anywhere with a photographer, if you do not mind.'; }
    C.bumpRel(n.id, -1); return r < o + 0.3 ? 'That is kind of you. But no. I would rather we stayed as we are.' : 'I do not think that would be wise, for either of us.';
  }
  if (k === 'date') {
    const c = s.court; if (!c || c.id !== n.id) return 'You are not courting anyone just now.'; c.last = s.day; c.dates++;
    const good = r < 0.55 + rel / 200;
    C.bumpRel(n.id, good ? 5 : 1); G.clock.minute += 90; s.cash = Math.max(0, (s.cash || 0) - 12);
    C.log(`Supper with ${n.name}${good ? ', and it went well' : ''}.`, 'life');
    return good ? 'A corner table at the hotel. They laugh at something you did not mean to be funny, and you walk the long way back.' : 'Supper at the hotel. It is pleasant, and a little careful. You talk about the weather more than you meant to.';
  }
  if (k === 'propose') { if (s.court?.id !== n.id) return 'You are not courting them.';
    s.asked['propose:' + n.id] = s.day;
    const o = clamp((rel - 30) / 60 + s.court.dates * 0.06 + ((tr.loyalty ?? 55) - 50) / 200, 0.05, 0.92);
    if (r < o) {
      s.spouse = { id: n.id, name: n.name, day: s.day }; p.kin.spouse = G.seed.you?.name; s.court = null; C.bumpRel(n.id, 15); C.nudge('approval', 1.5, 0, 100);
      C.log(`${n.name} said yes. You are to be married.`, 'life'); C.wire?.(`${G.seed.you?.name} and ${n.name} are to be married.`, 'The Esopus Courier');
      return 'Yes. Yes, of course. Ask me again properly when there is no one in the corridor, and I will say it again.';
    }
    C.bumpRel(n.id, -4); return 'Not yet. Ask me again when you know me better than you know your diary.';
  }
  if (k === 'unwoo') { s.court = null; C.bumpRel(n.id, -6); C.log(`You and ${n.name} stopped seeing each other.`, 'life'); return 'I see. Well. Thank you for saying it to my face.'; }
  return '';
}
