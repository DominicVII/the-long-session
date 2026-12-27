import { agentOperations, agentRank, enlist, intelDay, intelOf, launch, nextAgentRank, post } from '../js/game/intel.js';
import { geoOf } from '../js/game/geopolitics.js';

let checks = 0;
function equal(actual, expected, message = '') { checks++; if (!Object.is(actual, expected)) throw new Error((message ? message + ': ' : '') + 'expected ' + expected + ', got ' + actual); }
function ok(value, message) { checks++; if (!value) throw new Error(message); }

const G = {
  career: { s: { day: 1, name: 'Test Agent', money: { treasury: 50000 } } },
  seed: { you: { id: 'test-agent', name: 'Test Agent', age: 31 }, nation: { name: 'The Republic' }, npcs: [] },
};
const I = intelOf(G);
equal(enlist(G).ok, true, 'player can enlist');
const agent = I.player;
equal(agentRank(agent), 'Probationary Agent');
equal(nextAgentRank(agent).title, 'Field Agent');
ok(!agentOperations(agent).some(([key]) => ['raid', 'turn', 'extract'].includes(key)), 'probationary rank hides restricted operations');

const realm = Object.keys(geoOf(G).n).find((key) => key !== 'us');
equal(post(G, agent.cid, realm).ok, true, 'player can accept a field posting');
const treasury = G.career.s.money.treasury;
equal(launch(G, agent.cid, 'raid').ok, false, 'probationary rank cannot launch a raid');
equal(G.career.s.money.treasury, treasury, 'a blocked assignment does not charge the treasury');

agent.skill = 95; agent.nerve = 95; I.net[realm] = 100;
equal(launch(G, agent.cid, 'steal').ok, true, 'an authorized operation can start');
for (let day = 1; day <= 4; day++) { G.career.s.day = day; intelDay(G); }
equal(agent.successes, 1, 'successful operation is recorded');
equal(agent.rank, 1, 'earned experience and service promote the agent');
equal(agentRank(agent), 'Field Agent');

const loaded = JSON.parse(JSON.stringify(G));
equal(intelOf(loaded).player.rank, 1, 'rank persists through save serialization');
const savedAgent = intelOf(loaded).player;
savedAgent.state = 'captured'; savedAgent.realm = realm; savedAgent.exp = 1;
for (let day = 5; day <= 14; day++) { loaded.career.s.day = day; intelDay(loaded); }
equal(savedAgent.state, 'home', 'capture ends in deterministic release');
equal(savedAgent.rank, 1, 'release preserves rank');
equal(savedAgent.exp, 0.25, 'release applies the set exposure level');

export const RESULT = { checks, message: 'Bureau enlistment, rank gating, operation promotion, persistence, and release passed' };
console.log('PASS', RESULT.checks, RESULT.message);
