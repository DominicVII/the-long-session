// Courting & Family Romance — extended to support full progression (compliments,
// gifts, venue dates, courtship, proposal, engagement, wedding ceremony, moving in,
// pregnancy/adoption/children, divorce & reconciliation).
// Fixes: only a current, undivorced marriage counts as married; eligible adults
// from the full citizen register & genealogy qualify (opposite-sex, non-kin).
import {
  isCurrentlyMarried, isTargetFree, isEligiblePartner,
  romanceChoices, romanceAct,
} from './romance.js';

export const married = (G) => isCurrentlyMarried(G);
export const free = (p, G = null) => (G ? (isTargetFree(G, p, p) && isEligiblePartner(G, p, p)) : (!!p && !(p.kin?.spouse && !/\((?:former|divorced|ex)\)/i.test(p.kin.spouse)) && (p.kin?.age ?? p.age ?? 30) >= 21));

export function courtChoices(G, n, p) {
  return romanceChoices(G, n, p);
}

export function courtAct(G, n, p, k, opts) {
  return romanceAct(G, n, p, k, opts);
}
