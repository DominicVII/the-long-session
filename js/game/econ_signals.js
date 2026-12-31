// Pure, read-only economic signals interface for Neptune's citizen layer.
// Zero Math.random(), zero state mutation.
// Signature: econSignals(G, citizenId) -> { job, employerId, employerName, wage, rent, savings, rentBurden, employerHealth, recentEvents }
import { clamp, hashStr } from '../util.js';
import { DISTRICTS, peekSupplyEcon } from './supply_econ.js';

const DISTRICT_MAP = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;

function resolveCitizenName(G, citizenId) {
  if (citizenId == null || citizenId === '') return null;
  const idStr = String(citizenId);
  const people = G?.seed?.people || [];
  const byId = people.find((p) => String(p?.id) === idStr);
  if (byId?.name) return byId.name;
  const byName = people.find((p) => p?.name === idStr);
  if (byName?.name) return byName.name;
  return idStr;
}

function computeEmployerHealth(emp) {
  if (!emp) return null;
  if (emp.status === 'closed') return 0;
  const cashScore = clamp((emp.cash || 0) / 3200, 0, 1);
  const margin = emp.lastPL?.margin ?? 0;
  const marginScore = clamp((margin + 20) / 50, 0, 1);
  const streakAdj = clamp(((emp.profitStreak || 0) - (emp.lossStreak || 0)) * 0.05, -0.25, 0.25);
  return r3(clamp(cashScore * 0.5 + marginScore * 0.5 + streakAdj, 0, 1));
}

function mapEventType(kind) {
  switch (kind) {
    case 'HIRE': return 'hired';
    case 'LAYOFF': return 'laid off';
    case 'CLOSURE': return 'laid off';
    case 'PRICE_MOVE': return 'price shock';
    case 'RENT_HIKE': return 'rent hike';
    case 'RAISE': return 'raise';
    default: return String(kind || 'economic').toLowerCase();
  }
}

export function econSignals(G, citizenId) {
  const name = resolveCitizenName(G, citizenId);
  if (!name) {
    return {
      job: null,
      employerId: null,
      employerName: null,
      wage: null,
      rent: null,
      savings: null,
      rentBurden: null,
      employerHealth: null,
      recentEvents: [],
    };
  }

  const S = peekSupplyEcon(G);
  const cz = S.citizens?.[name] || null;
  const firms = S.firms || [];
  const openFirms = firms.filter((f) => f.status !== 'closed');

  const emp = cz?.employerId
    ? (firms.find((f) => f.id === cz.employerId) || null)
    : (openFirms.length ? openFirms[hashStr('esig:' + name) % openFirms.length] : null);

  const employed = !!emp && emp.status !== 'closed';
  const job = employed ? (emp.sector || null) : null;
  const employerId = employed ? (emp.id || null) : null;
  const employerName = employed ? (emp.name || null) : null;

  const distId = cz?.district || emp?.district || 'highstreet';
  const dist = DISTRICT_MAP[distId] || DISTRICTS[0];

  const wage = employed
    ? r2(cz?.wage ?? emp.wage ?? 6.2 * (S.indices?.wageIdx || 1))
    : 0;
  const rent = r2(dist.baseRent * 0.16 * (S.indices?.rentIdx || 1));
  const savings = r2(cz?.savings ?? (180 + (hashStr('sav:' + name) % 420)));
  const rentBurden = wage > 0 ? r3(clamp(rent / wage, 0, 1)) : 1;
  const employerHealth = emp ? computeEmployerHealth(emp) : null;

  // Gather the last few economic events that touched this citizen, their employer, or macro prices/rent
  const recentEvents = [];
  if (cz?.lastEvent) {
    const dayMatch = String(cz.lastEvent).match(/Day\s+(\d+)/);
    recentEvents.push({
      day: dayMatch ? Number(dayMatch[1]) : (S.day || 1),
      type: /Moved/.test(cz.lastEvent) ? 'rent hike' : 'hired',
      cause: cz.lastEvent,
    });
  }
  for (const ev of S.events || []) {
    if (recentEvents.length >= 5) break;
    if (!ev) continue;
    const touches = (emp && ev.firm === emp.name) || ev.kind === 'PRICE_MOVE' || ev.kind === 'CLOSURE';
    if (touches) {
      recentEvents.push({
        day: ev.d ?? (S.day || 1),
        type: mapEventType(ev.kind),
        cause: ev.cause,
      });
    }
  }
  if ((S.indices?.rentIdx || 1) >= 1.12 && recentEvents.length < 5) {
    recentEvents.push({
      day: S.day || 1,
      type: 'rent hike',
      cause: dist.name + ' commercial & residential rent index rose to ' + Math.round(S.indices.rentIdx * 100) + '%.',
    });
  }

  return {
    job,
    employerId,
    employerName,
    wage,
    rent,
    savings,
    rentBurden,
    employerHealth,
    recentEvents: recentEvents.slice(0, 5),
  };
}
