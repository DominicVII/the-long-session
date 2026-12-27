#!/usr/bin/env node
import { fieldCommandRole } from '../js/game/military.js';
import { armyOrder, armyUnitOrder, createArmySim, stepArmySim } from '../js/game/realtimewar.js';

let checks = 0;
function equal(actual, expected, message = '') { checks++; if (!Object.is(actual, expected)) throw new Error((message ? message + ': ' : '') + 'expected ' + expected + ', got ' + actual); }
function ok(value, message) { checks++; if (!value) throw new Error(message); }

equal(fieldCommandRole({ svc: 'army', track: 'enl', g: 4 }), 'rifle');
equal(fieldCommandRole({ svc: 'army', track: 'enl', g: 5 }), 'leader');
equal(fieldCommandRole({ svc: 'army', track: 'off', g: 1 }), 'leader');
equal(fieldCommandRole({ svc: 'army', track: 'off', g: 4 }), 'field');
equal(fieldCommandRole({ svc: 'army', track: 'off', g: 7 }), 'general');
equal(fieldCommandRole({ svc: 'navy', track: 'off', g: 7 }), 'rifle');
equal(fieldCommandRole(null, true), 'chief');

const sim = createArmySim({ career: { s: { day: 1 } } }, { a: 'us', b: 'north', seed: 407 });
const unit = sim.units.find((u) => u.side === 0 && u.t === 'inf');
const other = sim.units.find((u) => u.side === 0 && u.id !== unit.id);
ok(unit && other, 'simulation has a friendly infantry formation');

armyOrder(sim, 0, 'hold');
equal(armyUnitOrder(sim, unit.id, 'advance', 'Sergeant Ada'), true);
stepArmySim(sim, 0.25);
equal(unit.targetX === unit.x && unit.targetY === unit.y, false, 'local advance overrides the army hold');
equal(other.fieldOrder, undefined, 'local orders do not leak to other units');

equal(armyUnitOrder(sim, unit.id, 'hold'), true);
const holdX = unit.x, holdY = unit.y;
stepArmySim(sim, 0.25);
equal(unit.targetX, holdX);
equal(unit.targetY, holdY);
equal(armyUnitOrder(sim, 'missing-unit', 'hold'), false);
equal(armyUnitOrder(sim, unit.id, 'reserves'), false);
unit.state = 'routing';
equal(armyUnitOrder(sim, unit.id, 'advance'), false);
unit.state = 'advancing';
equal(armyOrder(sim, 0, 'advance', { clearLocal: true }), true);
equal(unit.fieldOrder, null, 'army-wide orders clear squad overrides');

export const RESULT = { checks, message: 'rank-gated field authority and local formation orders passed' };
console.log('PASS', RESULT.checks, RESULT.message);
