// The Military College on the River Road. Officers are made here: cadets at nineteen, three years, out as lieutenants.
// What there is to see and do:
// - The guard at the gate, day and night. Talk to them.
// - Drill on the parade ground in working hours (Saturday mornings too): a squad in a column of threes marching
//   round the square to a sergeant's calls, halting, dressing, standing at ease and stepping off again, and giving
//   eyes right as it passes the saluting base, where the Commandant stands on the steps of the Hall.
// - The Commandant: the College's wants (the Hall clock stopped since the storm cracked its escapement; greatcoats
//   for the first-years, who drill soaked; a bursary for a cadet who could not otherwise come), what it teaches,
//   and the drill: watched from the saluting base, or, for the head of state, the salute taken.
// - Lectures in the Hall, in a tiered theatre, at set hours on weekdays: map reading, navigation, field first aid,
//   supply and movement, orders and command (and the laws of war). The real thing, put the way an instructor puts it:
//   grid references, scale, contours, bearings and back bearings, grid and magnetic north, pacing, the order of first
//   aid, chest compressions, bleeding and shock, burns, rations and water, fuel, the twenty-four-hour clock, loads,
//   the five-paragraph order, the chain of command, prisoners, the wounded, the white flag and unlawful orders.
//   Sit at the back, or in any free chair in the rows; when the instructor turns to the visitor, answer. What you
//   learn is kept. Each term the College decides its own courses, one to each lecture hour, and a syllabus that runs
//   the term (terms.js): with live talk up the instructors decide it and write each day's lecture themselves; with it
//   off they give the standing lectures below.
// - The assault course behind the Hall, run against the clock.
import * as THREE from 'three';
import { Builder } from '../world/kit.js';
import { G as FURN } from '../world/furniture.js';
import { randomLook } from '../actors/rig.js';
import { COLLEGE as K } from '../world/college.js';
import { rng, clamp, el, bus, sleep, dateOf, hashStr } from '../util.js';
import { V3, headOf, faceTo, paintChalk, runLesson, stopLesson, lessonOn } from './lessonrun.js';
import * as TM from './terms.js';
import * as AL from './alma.js';
import * as RB from './ribbons.js';
import * as DO from './dressorder.js';
import { ensureWorldCitizens } from './stadiumlife.js';
import { militaryOf } from './military.js';
import { sew } from '../world/commandpost.js';
import { pickCitizens, cadetFields } from './paradeplan.js';
import { fitLook } from '../actors/rig.js';
import { UNIFORMS, uniformLook as acadLook, navalOf, classicTeams, seriesLine, rivalryBeat, endowMidshipman, BURSARY } from './academies.js';
import { REALMS } from './state.js';
import { ceremonialNow, scheduleAt, rosterOf, init as initAcadService } from './academyservice.js';

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const { tie: TIE } = UNIFORMS.college;
const CO = { x: -4900, z: -3000 }, W = 18, D = 22, H = 6.5;          // the lecture theatre, off the map
const X0 = CO.x - W / 2, X1 = CO.x + W / 2, Z0 = CO.z - D / 2, Z1 = CO.z + D / 2;
const ROOM = 'college:in', DAIS = 0.3, ROW0 = Z0 + 6.6, ROWD = 2.4, ROWH = 0.38, GAL = 1.9;
const SEATX = [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5];
const tierY = (i) => i * ROWH, rowZ = (i) => ROW0 + i * ROWD;
let INFO = null, OUT = null, RM = null, visit = null, RUN = null, GT = 0;   // GT: the game's own seconds, for scenes that wait on it

// ------------------------------------------------------------------ the College's own state
export function collegeOf(G) {
  const C = G.career, s = C.s;
  const c = (s.college ||= { clock: 0, coats: 0, scholar: null, sat: 0, right: 0, asked: 0, lessons: [], course: { best: 0, runs: 0 }, roll: 412 });
  if (c.clockDue && s.day >= c.clockDue) { c.clock = c.clockOk ? 1 : 0; c.clockDue = 0; if (c.clock) C.log('The Hall clock at the Military College is going again: the War Department sent the clockmaker.', 'town'); }
  if (c.coatsDue && s.day >= c.coatsDue) { c.coats = c.coatsOk ? 1 : 0; c.coatsDue = 0; if (c.coats) C.log('Greatcoats for the first-year cadets at the Military College, issued from the War Department\u2019s stores.', 'town'); }
  const b = c.scholar;
  if (b && !b.done && s.day >= b.grad) { b.done = true; C.log(`Cadet ${b.name} of ${b.state}, at the Military College on your bursary, passed out ${b.place}.`, 'town'); C.wire(`Cadet ${b.name} of ${b.state}, who came to the Military College on a bursary, passes out ${b.place}`, 'The Commonwealth Courier'); }
  return c;
}

// ------------------------------------------------------------------ its day
const SUBJECT_BY_HOUR = { 9: 'maps', 10: 'nav', 11: 'aid', 13: 'supply', 14: 'orders' };
const SUBJECT_NAME = { maps: 'Map reading', nav: 'Navigation', aid: 'Field first aid', supply: 'Supply and movement', orders: 'Orders and command' };
export function hoursNow(G) {
  const m = ((G.clock.minute % 1440) + 1440) % 1440, h = m / 60, dt = dateOf(G.career.s.day), sun = dt.weekday === 'Sunday', sat = dt.weekday === 'Saturday', wk = !sun && !sat, hol = !!dt.holiday;
  const drill = !sun && !hol && ((wk && h >= 8 && h < 17 && !(h >= 12 && h < 13)) || (sat && h >= 8 && h < 12));
  const open = !sun && h >= 7.5 && h < 18;
  const lecture = wk && !hol && h >= 9 && h < 15 && !(h >= 12 && h < 13) && SUBJECT_BY_HOUR[Math.floor(h)] ? Math.floor(h) : 0;
  let why = '';
  if (sun) why = 'Sunday: the cadets are at chapel and then their own; the Hall is shut.';
  else if (!open) why = h < 7.5 ? 'The Hall opens at half past seven.' : 'The Hall is shut for the night; only the guard is up.';
  else if (!lecture) why = hol ? `${dt.holiday.name}: no lectures today.` : sat ? 'Saturday: drill in the morning, no lectures.' : (h >= 12 && h < 13) ? 'The dinner hour: the cadets are in the mess.' : h < 9 ? 'Lectures begin at nine.' : 'Lectures are over for the day; the cadets are on the square or at their books.';
  return { open, drill, lecture, hour: Math.floor(h), why, sat, sun };
}

// ------------------------------------------------------------------ the lectures
// Each: title, the board as it fills, and the steps. T: the instructor explains (and the board shows line b); Q: a
// question to the room (a cadet answers, right or wrong, and is put right); Y: the question put to you.
function lessons(G) {
  const war = G.career.s.conflict?.war;
  return {
    maps: [
      { t: 'Grid references', board: ['Along the corridor, then up the stairs', 'Eastings first (across), then northings (up)', 'Four figures: the square. 4735', 'Six figures: tenths within it. 473356'], steps: [
        ['T', 'Every sheet is ruled in a grid of numbered lines, a kilometre apart on this one. The lines that run up and down are eastings, numbered along the bottom; the numbers grow as you go east.', 1],
        ['T', 'The lines that run across are northings, numbered up the side, growing as you go north. Always read the eastings first. Along the corridor, then up the stairs.', 0],
        ['T', 'A four-figure reference names a square by the two lines that meet at its bottom left corner. Easting 47, northing 35: square 4735.', 2],
        ['Q', 'The bridge on the wall map is in the square whose bottom left corner is easting 52 and northing 38. Its four-figure reference?', ['5238', '3852', '5338', '5239'], 'Eastings first, 52; then northings, 38. Square 5238.'],
        ['T', 'For more, divide the square into tenths each way by eye. Three tenths east of line 47 and six tenths north of line 35 is 473 356: a six-figure reference, good to a hundred metres.', 3],
        ['Y', 'The church stands five tenths east of easting 48 and two tenths north of northing 36. What is its six-figure reference?', ['485362', '362485', '486352', '485632'], 'Easting 48 and five tenths, 485; northing 36 and two tenths, 362. Together, 485 362.'],
        ['T', 'For tomorrow: the six-figure references of the three crossroads on your sheet. Eastings first, every time.'] ] },
      { t: 'Scale and distance', board: ['1:50,000: 1 cm on the map = 50,000 cm on the ground', '50,000 cm = 500 m', 'So 2 cm = 1 km', '1:25,000: 4 cm = 1 km'], steps: [
        ['T', 'The scale tells you how far the ground has been shrunk. One to fifty thousand: one centimetre on the map is fifty thousand centimetres on the ground.', 0],
        ['T', 'Fifty thousand centimetres is five hundred metres. So on this sheet two centimetres is a kilometre.', 2],
        ['Q', 'On a one to fifty thousand map two farms are eight centimetres apart. How far apart are they on the ground?', ['4 km', '8 km', '40 km', '400 m'], 'Two centimetres to the kilometre: eight centimetres is four kilometres.'],
        ['T', 'On a one to twenty-five thousand sheet the same kilometre takes four centimetres. More detail; less ground on the sheet.', 3],
        ['Y', 'On a one to twenty-five thousand map a road runs six centimetres between two villages. How long is it on the ground?', ['1.5 km', '3 km', '6 km', '150 m'], 'Twenty-five thousand centimetres is 250 metres; six of those is 1,500 metres, a kilometre and a half.'],
        ['T', 'Roads are not straight. Lay a piece of string along the bends, then straighten it against the scale bar.'] ] },
      { t: 'Contours', board: ['Contour: a line joining points of equal height', 'Close together: steep', 'Far apart: gentle', 'A vee pointing uphill: a valley. Pointing downhill: a spur'], steps: [
        ['T', 'A contour line joins points of the same height above the sea. Walk along one and you neither climb nor drop.', 0],
        ['T', 'Where the lines crowd together the ground is steep. Where they spread out it is gentle.', 2],
        ['Q', 'Ten-metre contours are crowded close on one face of a hill. What is that face like?', ['Steep', 'Gentle', 'Flat', 'Under water'], 'Crowded contours: the height changes fast over a short distance. Steep.'],
        ['T', 'Where the contours bend into a vee, see which way it points. A vee pointing uphill is a valley, where water runs. A vee pointing downhill is a spur, a ridge running down.', 3],
        ['Y', 'Contour lines cross a stream. Which way does the vee they make point?', ['Uphill, upstream', 'Downhill, downstream', 'Always north', 'They make no vee'], 'Where a stream cuts its valley the contours bend back up it: the vee points upstream, uphill.'],
        ['T', 'For tomorrow: from the contours alone, draw the hill on your sheet as it would look from the side.'] ] },
    ],
    nav: [
      { t: 'Bearings', board: ['A bearing: degrees clockwise from north, three figures', 'North 000 \u00b7 East 090 \u00b7 South 180 \u00b7 West 270', 'Back bearing: add 180, or take 180 off', '060 \u2192 240 \u00b7 300 \u2192 120'], steps: [
        ['T', 'A bearing is a direction in degrees, measured clockwise from north, and always said with three figures.', 0],
        ['T', 'North is zero zero zero. East, zero nine zero. South, one eight zero. West, two seven zero.', 1],
        ['Q', 'What bearing is south-west?', ['225', '135', '315', '270'], 'South is 180 and west is 270; south-west lies halfway: 225.'],
        ['T', 'The back bearing is the way home, the opposite direction. If the bearing is under one eighty, add one eighty. If it is over, take one eighty off.', 3],
        ['Y', 'You march out on a bearing of 070. On what bearing do you march straight back?', ['250', '110', '290', '070'], '070 is under 180, so add 180: 250.'],
        ['T', 'For tomorrow: the back bearings of 015, 190 and 345.'] ] },
      { t: 'Grid and magnetic north', board: ['Grid north: straight up the grid lines', 'Magnetic north: where the needle points', 'On this sheet: magnetic north 4\u00b0 west of grid north', 'Grid to magnetic: add 4 \u00b7 Magnetic to grid: take 4 off'], steps: [
        ['T', 'There are two norths on a sheet. Grid north runs straight up the grid lines. Magnetic north is where the compass needle points.', 1],
        ['T', 'They differ, and the difference changes with the place and the year, so it is printed in the margin of every sheet. On ours, magnetic north lies four degrees west of grid north.', 2],
        ['T', 'With the needle west of grid north, a bearing taken by compass is four more than the same bearing measured on the map. Grid to magnetic, add four. Magnetic to grid, take four off.', 3],
        ['Q', 'You measure a grid bearing of 120 off the map. What do you set on the compass?', ['124', '116', '120', '300'], 'Grid to magnetic: add four. 124.'],
        ['Y', 'Your compass gives a magnetic bearing of 200 to a church. What grid bearing do you draw on the map?', ['196', '204', '200', '020'], 'Magnetic to grid: take four off. 196.'],
        ['T', 'Forget it, and every kilometre you walk puts you some seventy metres off. Over ten kilometres that is seven hundred: the wrong hill.'] ] },
      { t: 'Pacing and time', board: ['Count each time the left foot lands', 'About 65 to the hundred metres, on the flat', 'More uphill, in mud, at night, under a load', 'On foot by road: about 4 km in the hour, halts included'], steps: [
        ['T', 'In the dark or in fog you measure distance by counting paces. Count each time the left foot comes down: a double pace.', 0],
        ['T', 'This afternoon each of you will pace a measured hundred metres on the square. Most of you will count about sixty-five.', 1],
        ['T', 'You will count more uphill, in mud, in the dark, and under a pack. Know your own counts for each.', 2],
        ['Q', 'A cadet counts 65 double paces to the hundred metres. How many to cover four hundred?', ['260', '65', '400', '165'], 'Sixty-five for each hundred: four times 65 is 260.'],
        ['T', 'A body of men on foot on a road makes about four kilometres in the hour, halts included. Across country, less; at night, less again.', 3],
        ['Y', 'At four kilometres in the hour, how long will a column take to march eighteen kilometres?', ['4 hours 30 minutes', '4 hours 18 minutes', '3 hours', '5 hours 30 minutes'], 'Eighteen over four is four and a half: four hours and thirty minutes.'],
        ['T', 'For tomorrow: your own count, from this afternoon, written in the front of your notebook.'] ] },
    ],
    aid: [
      { t: 'The first minutes', board: ['Danger \u00b7 Response \u00b7 Airway \u00b7 Breathing \u00b7 Circulation', 'Danger first: to you, to them, to others', 'Airway: tilt the head back, lift the chin', 'Breathing: look, listen, feel, for ten seconds'], steps: [
        ['T', 'A man is down. Before you touch him, look round for danger: traffic, fire, a wall about to fall. A second casualty helps no one.', 1],
        ['T', 'Then, in order: danger, response, airway, breathing, circulation.', 0],
        ['Q', 'What is the very first thing you do when you come upon a casualty?', ['Check for danger', 'Check his breathing', 'Move him into the shade', 'Give him water'], 'Danger first: to you, to him, to anyone else. Then the rest.'],
        ['T', 'Response: speak to him loudly and tap his shoulders. If he does not answer, shout for help.'],
        ['T', 'Airway: one hand on his forehead, tilt the head back; two fingers under the chin, lift. That lifts the tongue off the back of the throat.', 2],
        ['T', 'Breathing: watch the chest rise, listen at the mouth, feel his breath on your cheek, for no more than ten seconds.', 3],
        ['Y', 'He is not breathing normally. What do you do?', ['Send for help and start chest compressions', 'Put him in the recovery position', 'Give him water', 'Wait ten minutes and check again'], 'No normal breathing means his heart may have stopped. Get help coming and start compressions at once.'],
        ['T', 'Tomorrow, on the mannequins: thirty compressions to two breaths.'] ] },
      { t: 'Chest compressions', board: ['Heel of the hand on the centre of the chest', 'Arms straight; press down 5 to 6 cm, let it come back up', '100 to 120 a minute: about two a second', '30 compressions, then 2 breaths'], steps: [
        ['T', 'Kneel at his side. The heel of one hand on the centre of his chest, the other hand on top, fingers laced.', 0],
        ['T', 'Arms straight, shoulders over your hands. Press straight down five to six centimetres, and let the chest come all the way back up.', 1],
        ['T', 'Fast: a hundred to a hundred and twenty a minute. About two every second.', 2],
        ['Q', 'How deep do you press on a grown man\u2019s chest?', ['5 to 6 centimetres', '1 to 2 centimetres', '10 to 12 centimetres', 'As deep as you can'], 'Five to six centimetres: enough to squeeze the heart, and no more.'],
        ['T', 'After thirty, two breaths: tilt the head, pinch the nose, seal your mouth over his and blow for about a second, watching the chest rise.', 3],
        ['Y', 'What is the count of compressions to breaths?', ['30 to 2', '15 to 1', '5 to 1', '100 to 10'], 'Thirty compressions, then two breaths, over and over until help takes over or he breathes.'],
        ['T', 'Keep on until help takes over, he breathes, or you cannot go on. With two of you, change over every two minutes, before you tire.'] ] },
      { t: 'Bleeding and shock', board: ['Severe bleeding: firm, direct pressure on the wound', 'Soaked through? Another pad on top. Never lift it to look', 'Shock: pale, cold, sweating; a fast, weak pulse', 'Lay him down, raise the legs, keep him warm, nothing by mouth'], steps: [
        ['T', 'Severe bleeding kills in minutes. Press hard, directly on the wound, with a pad or your hand.', 0],
        ['T', 'If the blood soaks through, put another pad on top and keep pressing. Do not lift the first to look: you pull the clot away.', 1],
        ['Q', 'Blood soaks through the first dressing. What do you do?', ['Another pad on top, and keep pressing', 'Take it off and start again', 'Let it bleed, to clean the wound', 'Pour water on it'], 'Lifting the pad pulls away the clot. Add another on top, and press.'],
        ['T', 'After blood loss comes shock. He is pale, cold and sweating, his pulse fast and weak, and he may be confused.', 2],
        ['T', 'Lay him down. If his legs are not hurt, raise them. Keep him warm with a coat or a blanket. Give him nothing to eat or drink.', 3],
        ['Y', 'A man in shock asks for water. What do you do?', ['Wet his lips, but give him nothing to drink', 'Give him a full canteen', 'Give him something sweet to eat', 'Sit him up to drink'], 'He may need the surgeon, and he may be sick. Nothing by mouth; wet his lips if he asks.'],
        ['T', 'Then keep talking to him, and keep watching his breathing, until he is carried off.'] ] },
      { t: 'Burns', board: ['Cool running water, for twenty minutes', 'No ice, no butter, no grease', 'Cover loosely: cling film, or a clean dressing that will not shed', 'Leave blisters alone'], steps: [
        ['T', 'For a burn: cool it at once under cool running water, and keep it there twenty minutes. It feels a long time. It is the treatment.', 0],
        ['Q', 'How long should a burn be cooled under running water?', ['20 minutes', '30 seconds', '2 minutes', 'Until it stops hurting'], 'Twenty minutes of cool running water stops the burn going deeper.'],
        ['T', 'Never ice; never butter or grease. Ice harms the skin further, and grease holds the heat in.', 1],
        ['T', 'Then cover it loosely: cling film laid on, not wrapped tight, or a clean dressing that will not shed fluff into it. Leave blisters alone.', 3],
        ['Y', 'A cadet burns his hand on a stove, and someone runs for the butter. What do you say?', ['No: cool it under running water for twenty minutes', 'Yes, butter soothes a burn', 'Put ice straight on it', 'Wrap it tight in a dry towel'], 'Grease keeps the heat in. Cool running water, twenty minutes, then a loose clean cover.'],
        ['T', 'A burn bigger than his hand, or on the face, the hands or the feet, goes to the surgeon after it has been cooled.'] ] },
    ],
    supply: [
      { t: 'Feeding a company', board: ['A ration: one man for one day', 'A company of 120 for 5 days: 120 \u00d7 5 = 600 rations', 'Water: 4 litres a man a day here; more in heat', 'Always plan a spare tenth'], steps: [
        ['T', 'An army on the move is a town on the move, and it eats every day. A ration is what feeds one man for one day.', 0],
        ['T', 'A company of a hundred and twenty men out for five days needs a hundred and twenty times five: six hundred rations.', 1],
        ['Q', 'A platoon of 30 goes out for 4 days. How many rations?', ['120', '34', '90', '300'], 'Thirty men for four days: thirty times four is 120.'],
        ['T', 'Water weighs more and matters more. Our planning figure is four litres a man a day, and more in the summer heat.', 2],
        ['T', 'And always plan a spare tenth. Something is always lost, spoiled or late.', 3],
        ['Y', 'A section of 10 needs 4 litres a man a day for 3 days, with a spare tenth. How many litres in all?', ['132', '120', '130', '43'], 'Ten men, four litres, three days: 120. A tenth more is 12: 132 litres.'],
        ['T', 'A litre of water weighs a kilogram. A hundred and thirty-two litres is a hundred and thirty-two kilograms that somebody has to carry.'] ] },
      { t: 'Moving by road', board: ['Fuel: the distance \u00f7 the kilometres to the litre', 'A lorry: 4 km to the litre', '240 km \u00f7 4 = 60 litres', 'The 24-hour clock: 1:30 in the afternoon = 1330'], steps: [
        ['T', 'A lorry that runs four kilometres on a litre needs sixty litres for two hundred and forty kilometres. The distance, divided by the kilometres to the litre.', 2],
        ['Q', 'Five lorries each go 160 kilometres at 4 kilometres to the litre. How much fuel in all?', ['200 litres', '40 litres', '160 litres', '800 litres'], 'Each needs 160 over 4, which is 40 litres; five lorries need 200.'],
        ['T', 'Orders give times on the twenty-four-hour clock, so no one takes morning for evening. Half past one in the afternoon is thirteen thirty.', 3],
        ['Y', 'The column moves off at a quarter to seven in the evening. How is that written in the orders?', ['1845', '0645', '1945', '1745'], 'In the evening, add twelve to the hour: 6:45 is 18:45. One eight four five.'],
        ['T', 'On the open road the vehicles keep well apart, so that one mishap does not stop them all. For tomorrow: the fuel for your section\u2019s two lorries to Esopus and back.'] ] },
      { t: 'The load a man carries', board: ['A fit man marches all day with about a third of his weight', 'A 72 kg man: 24 kg', 'The heavy things go round', 'Too much, and he arrives too tired to fight'], steps: [
        ['T', 'A fit man can march all day carrying about a third of his own weight. More than that, and he pays for it in his back and his feet.', 0],
        ['Q', 'A cadet weighs 72 kilograms. About how much should he carry on a long march?', ['24 kg', '72 kg', '7 kg', '50 kg'], 'A third of 72 is 24 kilograms.', 1],
        ['T', 'The heavy things, the wireless, the water, the stretcher, are passed round, so that no one man carries them all day.', 2],
        ['Y', 'Six men share a 36-kilogram stretcher load equally. How much does each carry?', ['6 kg', '36 kg', '12 kg', '4 kg'], 'Thirty-six shared six ways is six kilograms each.'],
        ['T', 'An army that carries too much arrives too tired to do what it came for.', 3] ] },
    ],
    orders: [
      { t: 'The five-paragraph order', board: ['1. Situation: the other side, our own, the ground', '2. Mission: who, what, where, when, why', '3. Execution: how it will be done', '4. Service support: food, water, ammunition, the wounded', '5. Command and signal: who is where; how we talk'], steps: [
        ['T', 'Every order you give in the field has the same five paragraphs, in the same order, so that men who are tired and frightened know where to listen.'],
        ['T', 'One: Situation. What we know of the other side, where our own people are, the ground and the weather.', 0],
        ['T', 'Two: Mission. One sentence: who does what, where, when, and why. It is said twice.', 1],
        ['Q', 'Which paragraph says who does what, where, when and why?', ['The mission', 'The situation', 'Service support', 'Command and signal'], 'The mission: one sentence, said twice.'],
        ['T', 'Three: Execution, how it is to be done, and who does which part. Four: Service support, the food, the water, the ammunition, and what becomes of the wounded.', 3],
        ['T', 'Five: Command and signal. Where the commander will be, who takes over if he falls, and the signals.', 4],
        ['Y', 'Where in the order does a cadet learn what becomes of the wounded?', ['Service support', 'Execution', 'Situation', 'Mission'], 'The wounded, like the food and the ammunition, are service support: paragraph four.'],
        ['T', 'For tomorrow: the mission for clearing a fallen tree off the River Road by noon. One sentence: who, what, where, when, why.'] ] },
      { t: 'The chain of command', board: ['Section: about 10, under a corporal', 'Platoon: about 30, under a lieutenant', 'Company: about 120, under a captain or a major', 'Everyone knows who takes over if the commander falls'], steps: [
        ['T', 'The smallest body is the section: about ten men under a corporal.', 0],
        ['T', 'Three sections and a small headquarters make a platoon, about thirty, under a lieutenant. Three or four platoons make a company, about a hundred and twenty, under a captain or a major.', 2],
        ['Q', 'About how many men are there in a platoon?', ['30', '10', '120', '500'], 'Three sections of about ten: thirty or so.'],
        ['T', 'Every man knows who his commander is, and who takes over if that commander falls, and who after him. A body of men is never without a leader.', 3],
        ['Y', 'The platoon commander is hit. Who takes command?', ['The second in command, then the next senior', 'Whoever volunteers', 'No one, until a new officer is sent', 'The youngest'], 'It is settled beforehand: the second in command, and after him the next senior, all the way down.'],
        ['T', 'An order is obeyed, unless it is plainly unlawful. That is the next lecture.'] ] },
      { t: 'The laws of war', board: ['Fight only those who are fighting', 'Prisoners: disarmed, fed, sheltered, unharmed', 'The wounded of both sides cared for alike', 'A white flag asks to talk: never fake it, never fire on it', 'An unlawful order is not obeyed'], steps: [
        ['T', `War has laws, and they bind us whatever the other side does${war ? ', in this war as in any' : ''}.`],
        ['T', 'Fight only those who are fighting. Those who surrender, the wounded, the people of the towns: you protect them.', 0],
        ['T', 'A prisoner is disarmed, fed, given water and shelter, and not harmed or shamed. He gives his name, his rank and his number, and nothing more is forced from him.', 1],
        ['Q', 'A prisoner will say nothing beyond his name, rank and number. What do you do?', ['Nothing: that is all he must give', 'Threaten him', 'Stop his food', 'Strike him'], 'Name, rank and number are all he owes. Forcing more from him is a crime.'],
        ['T', 'The wounded of both sides are cared for alike, and the stretcher-bearers who wear the medics\u2019 mark are not fired on. A white flag asks to talk: to fake one, or to fire on one, is a crime.', 3],
        ['Y', 'An officer orders you to fire on men who are trying to surrender. What do you do?', ['Refuse: the order is unlawful', 'Obey: orders are orders', 'Fire over their heads', 'Ask for it in writing, then fire'], 'An order to kill men surrendering is unlawful, and an unlawful order is not obeyed. "I was ordered" is no defence.', 4],
        ['T', 'An army that keeps the law is believed when it speaks, and is surrendered to. That shortens wars.'] ] },
    ],
  };
}
const BLURB = { maps: 'Reading a map and the ground it shows: grid references, scale, contours, bearings.', nav: 'Finding the way by compass, pace and the stars, by day and night.', aid: 'Keeping the wounded alive until the surgeon: the order of first aid, bleeding, shock, burns.', supply: 'Feeding, watering and moving a force: rations, water, fuel, loads and the clock.', orders: 'Giving orders that are understood and carried out, and the laws that bind them.' };
export function instOf(G) {
  const L = lessons(G);
  return { key: 'college', name: 'the Military College', kind: 'college',
    standing: TM.HOURS.map((h) => { const subj = SUBJECT_BY_HOUR[h]; return { h, subj, title: SUBJECT_NAME[subj], blurb: BLURB[subj], lessons: L[subj] }; }),
    ctx: (h) => {
      const s = G.career.s, dt = dateOf(s.day), nat = G.seed?.nation?.name || 'the Republic', cf = s.conflict, foe = cf?.k ? (REALMS[cf.k] || cf.k) : null;
      const who = h ? staff(SUBJECT_BY_HOUR[h] || 'maps') : null;
      return `You are the Academic Board of the Military College on the River Road outside Esopus, the capital of ${nat}. Officers are made here: cadets come at nineteen, stay three years and leave as lieutenants. ${cf?.war && foe ? `The country is at war with ${foe}.` : foe ? `There is trouble with ${foe}, short of war.` : 'The country is at peace.'} It is ${dt.month} ${dt.year}. You decide, yourselves, what the College teaches: real, practical, correct knowledge that an officer needs. Any example place is in this country: the River Country, the Kill, the hills above Esopus. Do not name real people or real countries. Plain text, no markdown.${who ? ` The instructor at ${TM.hourName(h)} is ${who.call}.` : ''}`;
    } };
}
function courseNow(G, h) { const t = TM.current(G, 'college'); return t ? t.courses.find((x) => x.h === h) || null : null; }
// the day's lecture, written ahead while you walk in, so that it is ready when the hour is
function prepare(G) {
  const hrs = hoursNow(G); if (!hrs.lecture) return;
  const I = instOf(G);
  TM.decide(G, I).then((t) => { const c = t.courses.find((x) => x.h === hrs.lecture); if (c && c.src === 'model' && visit) return TM.session(G, I, c, { who: visit.teacher?.call }); }).catch(() => {});
}
function pickLesson(G, subj) { const all = lessons(G)[subj] || []; return all.length ? all[(G.career.s.day + 3) % all.length] : null; }

// ------------------------------------------------------------------ people
const FIRST = { f: ['Anna', 'Johanna', 'Marit', 'Lies', 'Clara', 'Hanna', 'Sofie', 'Femke', 'Eva', 'Ida', 'Roos', 'Mira'], m: ['Pieter', 'Jan', 'Willem', 'Hendrik', 'Joris', 'Maarten', 'Thomas', 'Daniel', 'Kees', 'Ruben', 'Samuel', 'Arend', 'Teun', 'Lucas', 'Bram', 'Elias', 'Frans', 'Gerrit'] };
const SURN = ['de Wit', 'van Dam', 'Brouwer', 'Hendriks', 'Jansen', 'de Groot', 'Visser', 'Bos', 'Kuiper', 'Hoek', 'Schouten', 'van Rijn', 'Mol', 'Verhoef', 'Dekker', 'Blom', 'Hasbrouck', 'Ten Broeck', 'Roosa', 'Elmendorf', 'DuBois', 'Bevier', 'LeFevre', 'Schoonmaker'];
function nameOf(seed, fem) { const f = (fem ? FIRST.f : FIRST.m)[hashStr('cf' + seed) % (fem ? FIRST.f : FIRST.m).length], s = SURN[hashStr('cs' + seed) % SURN.length]; return { first: f, sur: s, full: `${f} ${s}` }; }
const uniformLook = (seed, fem, o) => acadLook('college', seed, fem, o);
function staff(key) {   // the College's officers: seeded by post
  const r = rng('staff:' + key), fem = key === 'nav' || key === 'aid' ? r() < 0.5 : r() < 0.2, nm = nameOf(hashStr(key) % 977 + 31, fem);
  const rank = key === 'cmdt' ? 'Brigadier' : key === 'rsm' ? 'Sergeant Major' : key === 'orders' || key === 'supply' ? 'Major' : 'Captain';
  return { fem, ...nm, rank, call: `${rank} ${nm.sur}`, seed: 60000 + (hashStr('staff' + key) % 9000) };
}
// the College's officers by post ('orders' teaches Orders and command), for whoever needs to name one
export function collegeStaff(key) { return staff(key); }
// the College's staff in their own service's dress, with the ribbons their years have earned (none on a greatcoat);
// navigation is taught by an officer seconded from the Air Service
const STAFF_RANK = { Brigadier: 3, Major: 2, Captain: 1 };
const NUMW = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const svcOf = (key) => (key === 'nav' ? 'air' : 'army');
function staffDress(T, key, o = {}) {
  const svc = svcOf(key), rank = STAFF_RANK[T.rank] ?? 0, rack = RB.serviceRack(svc, T.seed, { rank, kind: rank ? 'officer' : 'nco', instructor: true });
  // o.order (dressorder.js): the Commandant and the drill sergeant take the parade in full dress, the square's drill in drill order
  if (o.order && o.order !== 'service' && svc === 'army') return { look: DO.staffLook('college', T.seed, T.fem, o.coat ? 'coat' : o.order, { rank, age: o.age, cap: o.cap }), rack, svc, tie: TIE };
  return { look: RB.dress(uniformLook(T.seed, T.fem, o), svc, o.coat ? [] : rack, { rank }), rack, svc, tie: svc === 'air' ? RB.SERVICES.air.tie : TIE };
}
// a cadet in the order of dress of the hour (o.order: full, service, drill, pt; o.coat a greatcoat over service dress)
const cadetDress = (G, seed, fem, o = {}) => DO.cadetLook('college', seed, fem, o.coat ? 'coat' : o.order || 'service', { day: G.career.s.day, rack: RB.cadetRack(G.career.s.day, seed), cap: !!o.cap, age: o.age });
// the cadets on guard and at drill are named young citizens of the world roster, their own faces in the College's cloth
// young citizens for the College's own duties (the gate sentries, the drill squad): never anyone on the academy service's
// live roll (game/academyservice.js spawns its first twenty-four to lectures, mess and parade), who is elsewhere already
function rosterCadets(G, n, key) {
  ensureWorldCitizens(G);
  const exclude = new Set([G.seed?.you?.name, ...militaryOf(G).people.map((p) => p.n), ...(G.cast?.list || []).map((q) => q.name)]);
  for (const acad of ['college', 'naval']) { try { for (const st of rosterOf(G, acad).slice(0, 24)) exclude.add(st.name); } catch (e) { /* the service is not up yet */ } }
  return pickCitizens(G.seed.npcs, n, { key, exclude, young: true });
}
// (in the order of dress of the hour, dressorder.js: o.order full, service, drill or pt; o.coat a greatcoat)
function citizenCadet(G, c, o = {}) {
  const l = Array.isArray(c.look) ? c.look.slice() : randomLook(hashStr('cit:' + c.name) % 100000);
  fitLook(l, c.name);
  const seed = hashStr(c.name) % 100000;
  return DO.cadetLook('college', seed, !!l[6], o.coat ? 'coat' : o.order || 'service', { base: cadetFields(l, UNIFORMS.college, !!o.coat), years: c.age, day: G.career.s.day, rack: RB.cadetRack(G.career.s.day, seed), cap: o.cap ?? true });
}
const surnameOf = (nm) => String(nm).trim().split(/\s+/).slice(-1)[0];
const callYou = (G) => G.address || 'sir';
const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ------------------------------------------------------------------ started with the world: the tower clock, the gate, the square, the course
export function init(G, info) {
  INFO = info; if (!info) return;
  import('./collegeoffice.js').then((m) => m.initCollegeOffice(G, info)).catch((e) => console.warn('college office', e));
  import('./navaloffice.js').then((m) => m.initNavalOffice(G)).catch((e) => console.warn('naval office', e));
  import('./chaincommand.js').then((m) => m.initChainOfCommand(G)).catch((e) => console.warn('chain of command', e));
  (G.tickers ||= []).push((dt) => { try { tick(G, dt); } catch (e) { console.warn('college', e); } });
}
let _chk = 0, _svcChk = 0;
function tick(G, dt) {
  GT += dt;
  // the academies' timetable (academyservice.js: the cadets and midshipmen at chapel, mess, lectures, drill and liberty)
  // runs from the first time anyone comes within sight of either campus, not only after a word with a cadet
  if (!G.academyService && G.player?.body && (_svcChk -= dt) <= 0) {
    _svcChk = 2;
    const p = G.player.body.pos;
    if (Math.hypot(p.x - K.gx, p.z + 100) < 420 || Math.hypot(p.x - 822, p.z + 120) < 420) { try { initAcadService(G); } catch (e) { console.warn('academyservice', e); } }
  }
  const c = G.career?.s ? collegeOf(G) : null;
  // the clock on the tower: stopped at twenty past four until it is mended
  if (INFO.clock?.length) {
    const m = c?.clock ? ((G.clock.minute % 1440) + 1440) % 1440 : 16 * 60 + 20;
    const ha = ((m / 60) % 12) / 12 * Math.PI * 2, ma = (m % 60) / 60 * Math.PI * 2;
    for (const f of INFO.clock) { f.h.rotation.z = -ha; f.m.rotation.z = -ma; }
  }
  // people out of doors: there while you are anywhere near, as the hour has them
  _chk -= dt;
  if (_chk <= 0) {
    _chk = 1.5;
    const p = G.player.body.pos, d = Math.hypot(p.x - K.gx, p.z + 100);
    if (d < 280 && !OUT && G.running !== false) spawnOutside(G);
    else if (d > 340 && OUT) despawnOutside(G);
    if (OUT) { syncHours(G); keep(G); }
  }
  if (OUT?.squad) squadTick(G, dt);
  if (RUN) courseTick(G);
  if (visit) { const p = G.player.body.pos; if (Math.hypot(p.x - CO.x, p.z - CO.z) > 40) leaveHall(G, true); }
}

// a new day (or a jump in the clock) sends everyone back to their own schedules; the College's people have none but this
function keep(G) {
  const all = [...OUT.people, ...(OUT.squad ? [...OUT.squad.cadets, OUT.squad.sgt] : []), ...(OUT.cmdt ? [OUT.cmdt] : [])];
  for (const n of all) {
    if (!n.cscript) n.cscript = n.script;
    if (n.script !== n.cscript || n.state === 'gone') { n.script = n.cscript; n.placeAt(n.cscript); }
    if (n.drill && n.state !== 'drill') { n.state = 'drill'; n.path = null; }
  }
}
function spawnOutside(G) {
  OUT = { people: [], sentries: [], cmdt: null, squad: null, key: '' };
  const guards = rosterCadets(G, INFO.sentries.length, 'college:sentry');
  INFO.sentries.forEach((st, i) => {
    const c = guards[i]; if (!c) return;
    const seed = hashStr(c.name) % 100000;
    const n = G.cast.spawn({ id: 'college:sentry' + i, name: c.name, title: 'On guard at the gate of the Military College', role: 'public', seed, look: citizenCadet(G, c, { cap: true, order: 'full', coat: !!(collegeOf(G).coats && wetNow(G)) }), party: 'IND', x: st.x, y: 0, z: st.z, tie: TIE });
    n.college = 'sentry'; n.dressLock = 1; n.rackSeed = seed; n.call = 'Cadet ' + surnameOf(c.name); n.doing = 'on guard'; n.script = { type: 'spot', key: 'college:sentry' + i, x: st.x, y: 0, z: st.z, yaw: st.yaw }; n.placeAt(n.script);
    OUT.people.push(n); OUT.sentries.push(n);
  });
}
function despawnOutside(G) {
  if (!OUT) return;
  for (const n of OUT.people) { try { G.cast.remove(n); } catch (e) { /* */ } }
  if (OUT.squad) for (const n of [...OUT.squad.cadets, OUT.squad.sgt]) { try { G.cast.remove(n); } catch (e) { /* */ } }
  if (OUT.cmdt) { try { G.cast.remove(OUT.cmdt); } catch (e) { /* */ } }
  OUT = null;
}
const wetNow = (G) => (G.sky?.w?.rain || 0) > 0.2;
function syncHours(G) {
  const hrs = hoursNow(G), c = collegeOf(G), wet = wetNow(G), coats = !!(c.coats && wet);
  // the squad is on the square at morning colours and the evening parade, in full dress, and at the afternoon's drill,
  // in drill order (dressorder.js); greatcoats over service dress in the wet, once the College has them
  let phase = 'quarters'; try { phase = scheduleAt(G).k; } catch (e) { /* */ }
  const ceremonial = ceremonialNow(G) || (phase === 'drill' && hrs.drill);
  const order = coats ? 'coat' : DO.orderFor(phase);
  const key = `${ceremonial}:${order}`;
  if (key === OUT.key) return;
  OUT.key = key;
  // a change of dress (greatcoats on in the wet, off again in the dry) keeps the squad where it is, in step
  const prev = OUT.squad;
  for (const n of prev ? [...prev.cadets, prev.sgt] : []) { try { G.cast.remove(n); } catch (e) { /* */ } }
  OUT.squad = null;
  if (!ceremonial) { if (OUT.cmdt) { try { G.cast.remove(OUT.cmdt); } catch (e) { /* */ } } OUT.cmdt = null; return; }
  // the Commandant on the steps of the Hall
  if (!OUT.cmdt) {
    const S = staff('cmdt'), b = INFO.base;
    const cm = G.cast.spawn({ id: 'college:cmdt', name: S.full, title: 'Commandant of the Military College', role: 'public', seed: S.seed, look: staffDress(S, 'cmdt', { cap: true, officer: true, age: 0.62, order: order === 'full' ? 'full' : 'service', coat: coats }).look, party: 'IND', x: b.x + 3.4, y: b.y, z: b.z + 0.2, tie: TIE });
    cm.college = 'commandant'; cm.call = S.call; cm.script = { type: 'spot', key: 'college:cmdt', x: b.x + 3.4, y: b.y, z: b.z + 0.2, yaw: 0 }; cm.placeAt(cm.script); cm.onAir = { look: null, talk: 0 };
    OUT.cmdt = cm;
  }
  OUT.cmdt.doing = wet && !c.coats ? 'watching the drill in the rain' : 'watching the drill';
  // the squad: eighteen in a column of threes, and their sergeant
  const cadets = [], squad = rosterCadets(G, 18, 'college:squad');
  for (let k = 0; k < squad.length; k++) {
    const c = squad[k], seed = hashStr(c.name) % 100000;
    const n = G.cast.spawn({ id: 'college:sq' + k, name: c.name, title: 'A cadet of the Military College', role: 'public', seed, look: citizenCadet(G, c, { coat: coats, order }), party: 'IND', x: K.sq.x0 + 10, y: 0.04, z: K.sq.z0 + 6, tie: TIE });
    n.college = 'squad'; n.dressLock = 1; n.noTalk = true; n.doing = 'at drill'; n.script = { type: 'spot', key: 'college:sq' + k, x: n.pos.x, y: 0.04, z: n.pos.z }; n.placeAt(n.script);
    n.state = 'drill'; n.slot = { rank: Math.floor(k / 3), file: (k % 3) - 1 }; n.drill = (m, dt) => placeCadet(m, dt); n.onAir = { look: null, talk: 0 };
    cadets.push(n);
  }
  const R = staff('rsm');
  const sg = G.cast.spawn({ id: 'college:sgt', name: R.full, title: 'Drill sergeant, the Military College', role: 'public', seed: R.seed, look: staffDress(R, 'rsm', { cap: true, age: 0.42, coat: coats, order }).look, party: 'IND', x: K.sq.x0 + 8, y: 0.04, z: K.sq.z0 + 4, tie: TIE });
  sg.college = 'sergeant'; sg.dressLock = 1; sg.noTalk = true; sg.call = R.call; sg.doing = 'drilling a squad'; sg.script = { type: 'spot', key: 'college:sgt', x: sg.pos.x, y: 0.04, z: sg.pos.z }; sg.placeAt(sg.script);
  sg.state = 'drill'; sg.slot = { sgt: true }; sg.drill = (m, dt) => placeCadet(m, dt); sg.onAir = { look: null, talk: 0 };
  const Q = OUT.squad = { cadets, sgt: sg, s: 0, v: 0, want: 1.45, phase: 'march', t: 0, step: 0, lap: 0, eyes: null, eyesOn: null, review: null, coats };
  if (prev) for (const k of ['s', 'v', 'want', 'phase', 't', 'step', 'lap', 'eyes', 'eyesOn', 'review']) Q[k] = prev[k];
  for (const n of [...cadets, sg]) placeCadet(n, 0.016);
}

// ------------------------------------------------------------------ the square: a route round it, and a column of threes following it
const ROUTE = (() => {
  const xW = 589, xE = 641, zN = -125.5, zS = -86, r = 5, segs = [];
  const line = (x0, z0, x1, z1) => segs.push({ k: 'l', x0, z0, x1, z1, len: Math.hypot(x1 - x0, z1 - z0) });
  const arc = (cx, cz, a0, a1) => segs.push({ k: 'a', cx, cz, a0, a1, r, len: Math.abs(a1 - a0) * r });
  line(xE - r, zN, xW + r, zN); arc(xW + r, zN + r, -Math.PI / 2, -Math.PI);          // along the front of the Hall, heading west; the turn
  line(xW, zN + r, xW, zS - r); arc(xW + r, zS - r, Math.PI, Math.PI / 2);            // down the west side; the turn
  line(xW + r, zS, xE - r, zS); arc(xE - r, zS - r, Math.PI / 2, 0);                  // along the far side; the turn
  line(xE, zS - r, xE, zN + r); arc(xE - r, zN + r, 0, -Math.PI / 2);                  // up the east side; the turn
  let L = 0; for (const g of segs) { g.s0 = L; L += g.len; }
  return { segs, L, halt: segs[4].s0 + segs[4].len / 2, past: { x0: 627, x1: 603 } };
})();
function routeAt(s, out = {}) {
  const R = ROUTE; s = ((s % R.L) + R.L) % R.L;
  for (const g of R.segs) {
    if (s > g.s0 + g.len) continue;
    const u = (s - g.s0) / g.len;
    if (g.k === 'l') { out.x = g.x0 + (g.x1 - g.x0) * u; out.z = g.z0 + (g.z1 - g.z0) * u; out.tx = (g.x1 - g.x0) / g.len; out.tz = (g.z1 - g.z0) / g.len; }
    else { const a = g.a0 + (g.a1 - g.a0) * u, sg = Math.sign(g.a1 - g.a0); out.x = g.cx + g.r * Math.cos(a); out.z = g.cz + g.r * Math.sin(a); out.tx = -Math.sin(a) * sg; out.tz = Math.cos(a) * sg; }
    return out;
  }
  return out;
}
const _p = {}, SGT = { svc: 'army', track: 'enl', g: 9 };
function placeCadet(n, dt) {
  const Q = OUT?.squad; if (!Q) return;
  const sl = n.slot, gapF = 0.95, gapR = 1.15;
  let s, off;
  if (sl.sgt) { s = Q.s - 1.2; off = -(gapF + 1.7); } else { s = Q.s - sl.rank * gapR; off = sl.file * gapF; }
  routeAt(s, _p);
  const rx = -_p.tz, rz = _p.tx;   // the right hand
  n.pos.x = _p.x + rx * off; n.pos.z = _p.z + rz * off; n.pos.y = 0.04;
  const yaw = Math.atan2(_p.tx, _p.tz); n.yaw = Q.v > 0.05 ? yaw : n.yaw + ((((yaw - n.yaw) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 4);
  n.vel.set(_p.tx * Q.v, 0, _p.tz * Q.v);
  // the sergeant's stripes, sewn on the sleeve as on any enlisted coat (never on a cadet)
  if (sl.sgt && n.rig) sew(n.rig, SGT);
  // eyes right (or dressing): heads to the right, or on whoever takes the salute
  if (!sl.sgt && n.onAir) n.onAir.look = Q.eyes === 'right' ? (Q.eyesOn ? Q.eyesOn() : { x: n.pos.x + rx * 6, y: 1.6, z: n.pos.z + rz * 6 }) : null;
}
function call(G, text, loud = true) {
  const Q = OUT?.squad, sg = Q?.sgt; if (!sg) return;
  const p = G.player.body.pos; if (Math.hypot(p.x - sg.pos.x, p.z - sg.pos.z) > (loud ? 60 : 30)) return;
  sg.onAir.talk = Math.min(2.5, 0.6 + text.length * 0.05);
  bus.emit('bark', { npc: sg, name: sg.call, text, why: 'work' });
}
function squadTick(G, dt) {
  const Q = OUT.squad; if (!Q) return;
  Q.t += dt;
  // the pace: up to the quick march or down to the halt, over a couple of paces
  Q.v += clamp(Q.want - Q.v, -dt * 1.6, dt * 1.6);
  const s0 = Q.s; Q.s += Q.v * dt;
  const ws = (x) => ((x % ROUTE.L) + ROUTE.L) % ROUTE.L, a = ws(s0), b = ws(Q.s);
  const crossed = (mark) => (a <= mark && b > mark) || (a > b && (mark >= a || mark < b));
  if (Q.phase === 'march') {
    // the march past: eyes right to whoever stands at the saluting base
    routeAt(Q.s, _p); const lead = _p.x, onFront = _p.tz === 0 && _p.tx < 0 && Math.abs(_p.z - (-125.5)) < 0.5;
    const tail = routeAt(Q.s - 5 * 1.15, {});
    const reviewer = Q.review ? 'you' : OUT.cmdt ? 'cmdt' : null;
    if (reviewer && !Q.eyes && onFront && lead < ROUTE.past.x0 && lead > ROUTE.past.x1 + 4) { Q.eyes = 'right'; Q.eyesOn = () => { const h = reviewer === 'you' ? G.player.head : OUT.cmdt?.head; return h ? { x: h.x, y: h.y, z: h.z } : null; }; call(G, 'Squad, eyes\u2026 right!'); }
    if (Q.eyes === 'right' && tail.x < ROUTE.past.x1 && tail.tx < 0) { Q.eyes = null; Q.eyesOn = null; call(G, 'Eyes\u2026 front!'); if (Q.review) Q.review.passed = true; }
    if (crossed(ROUTE.halt) && !Q.review) { Q.lap++; if (Q.lap % 2 === 1) { Q.phase = 'halting'; Q.t = 0; call(G, 'Squad\u2026 halt!'); Q.want = 0; } else call(G, 'Left, right, left, right, left\u2026', false); }
    else if (Q.t > 9) { Q.t = 0; Q.shouts = (Q.shouts || 0) + 1; call(G, ['Left\u2026 left\u2026 left, right, left!', 'Pick it up at the back!', 'Heads up! Swing those arms!', 'Check your dressing, the centre file!'][Q.shouts % 4], false); }
  } else if (Q.phase === 'halting') {
    if (Q.v < 0.02) { Q.v = 0; Q.phase = 'halted'; Q.t = 0; Q.step = 0; }
  } else if (Q.phase === 'halted') {
    const seq = [[2.5, 'Right\u2026 dress!', () => { Q.eyes = 'right'; Q.eyesOn = null; }], [6, 'Eyes\u2026 front!', () => { Q.eyes = null; }], [8.5, 'Stand at\u2026 ease!'], [17, 'Squad\u2026 \u2019shun!'], [19.5, 'By the left\u2026 quick\u2026 march!', () => { Q.phase = 'march'; Q.want = 1.45; Q.t = 0; }]];
    while (Q.step < seq.length && Q.t >= seq[Q.step][0]) { const [, txt, fn] = seq[Q.step++]; call(G, txt); fn?.(); }
  }
}

// ------------------------------------------------------------------ talking to them
export async function talk(G, n) {
  if (n.college === 'commandant') return commandantScene(G, n);
  if (n.college === 'sentry') return sentryScene(G, n);
  if (n.college === 'instructor') return instructorScene(G, n);
  if (n.college === 'cadet') return cadetScene(G, n);
  if (n.college === 'adjutant') { const m = await import('./academyservice.js'); return m.adjutantScene(G, n); }
  // JAP-101: the duty officer of the Commander-in-Chief's Office ('duty'), the flag lieutenant of the Supreme Admiral's
  // Office ('naval'), midshipmen and spectators had no scene here, so E on them returned at once and no conversation
  // opened. They now get the ordinary conversation, which stays open until you or they end it.
  const { talkTo } = await import('./talk.js');
  return talkTo(G, n);
}
async function sentryScene(G, n) {
  const hrs = hoursNow(G), you = callYou(G);
  let line = `${n.call} comes to attention. \u201c${capFirst(you)}. ${hrs.open ? 'The College is open to visitors. The Hall is straight on, across the square' + (hrs.drill ? ', and the Commandant is on its steps while the squads are out' : '') + '.' : 'The College is closed to visitors at this hour. I can send word up to the Hall if it will not wait.'}\u201d`;
  await faceTo(G, n, async (mouth) => { try {
    const seen = new Set();
    for (let g = 0; g < 5; g++) {
      mouth(line);
      const ch = [];
      if (!seen.has('what')) ch.push({ t: 'What are you guarding?', k: 'what' });
      if (!seen.has('long')) ch.push({ t: 'How long is your watch?', k: 'long' });
      if (!seen.has('why')) ch.push({ t: 'Why did you join?', k: 'why' });
      if (!seen.has('rib') && n.rackSeed != null) ch.push({ t: 'What are your ribbons for?', k: 'rib' });
      ch.push({ t: 'Carry on', k: 'bye' });
      const r = await G.ui.say({ name: n.name, role: n.title, line, choices: ch });
      const k = ch[r]?.k; if (!k || k === 'bye') break; seen.add(k);
      if (k === 'rib') line = RB.cadetSays(G.career.s.day, n.rackSeed);
      else if (k === 'what') line = `\u201cThe gate, ${you}, and the book: everyone in and out, and the time. Nobody minds a visitor. It is the practice of doing it properly that matters; the night it counts, we will not have to think.\u201d`;
      else if (k === 'long') line = `\u201cTwo hours on and four off, through the day and the night. The worst is three in the morning, in the rain, with the River Road empty. You learn to keep yourself awake without moving.\u201d`;
      else line = rng('why' + n.id)() < 0.5 ? `\u201cMy father kept a farm by the river, and his father. I wanted to see something of the country first, and I would rather learn to lead than be told.\u201d` : `\u201cThe College takes you for what you can do, not who your people are. Three years and I go out a lieutenant. Nowhere else would have had me at nineteen with nothing.\u201d`;
    }
  } finally { G.ui.endTalk(); } });
}
async function commandantScene(G, n) {
  const C = G.career, s = C.s, c = collegeOf(G), you = callYou(G), hrs = hoursNow(G);
  // the College knows its own, and the Classic's other side
  const ours = AL.mine(G)?.k;
  let line = `${n.call} returns your greeting. \u201c${capFirst(you)}, ${ours === 'college' ? 'welcome back to the College. One of ours: the cadets will want to see you' : ours === 'naval' ? 'you are welcome at the College, Academy hand or not. The cadets will mind their manners' : 'you are welcome at the College'}. You find us at drill. What can I show you?\u201d`, after = null;
  await faceTo(G, n, async (mouth) => { try {
    for (let g = 0; g < 9; g++) {
      mouth(line);
      const ch = [{ t: 'How is the College?', d: 'The corps, the year, what it lacks', k: 'how' }];
      if (!c.clock && !c.clockDue) { ch.push({ t: 'Mend the Hall clock yourself \u00b7 ' + fmt(240), d: 'A new escapement from the clockmaker in Esopus', k: 'clock' }); ch.push({ t: 'Put the clock to the War Department', d: 'It may be weeks; it may not come', k: 'clockwd' }); }
      if (!c.coats && !c.coatsDue) { ch.push({ t: 'Greatcoats for the first-years \u00b7 ' + fmt(660), d: 'A hundred and ten of them drill soaked', k: 'coats' }); ch.push({ t: 'Put the greatcoats to the War Department', d: 'From stores, if stores have them', k: 'coatswd' }); }
      if (!c.scholar) ch.push({ t: 'A bursary for one cadet \u00b7 ' + fmt(300), d: 'Three years\u2019 keep for someone who could not come otherwise', k: 'bursary' });
      if (hrs.drill && OUT?.squad) ch.push(G.isHead ? { t: 'Take the salute', d: 'The squad marches past the saluting base', k: 'salute' } : { t: 'Watch the drill from the saluting base', d: 'The squad marches past', k: 'salute' });
      ch.push({ t: 'The Naval Academy, and the Pong Classic', d: seriesLine(G), k: 'navy' });
      const N = navalOf(G);
      if (!N.scholar || N.scholar.done) ch.push({ t: 'A midshipman\u2019s bursary at the Naval Academy \u00b7 ' + fmt(BURSARY), d: 'Kept at the river mouth, on your name', k: 'midshipman' });
      ch.push({ t: 'What do the cadets learn here?', k: 'learn' }, { t: 'The ribbons the cadets wear', d: 'What each is for, and yours', k: 'ribbons' }, { t: 'Thank you, Commandant', k: 'bye' });
      const r = await G.ui.say({ name: n.name, role: n.title, line, choices: ch });
      const k = ch[r]?.k; if (!k || k === 'bye') break;
      if (k === 'ribbons') {
        line = `\u201cEvery cadet has the College ribbon from the day they are sworn in, and one more for each course as they pass its examination: Map and Compass, Field Dressing, Navigation, Supply and Movement, Orders and Command. The examinations go in turn through the term, and the passes are read out on the Friday. Then the assault course inside the standard time, a clean year for Good Conduct, and the Drill Prize, which one cadet in a term wears. The Academy does the same at the river mouth in blue, and the Air Service has its own; Captain ${staff('nav').sur} of the Air Service takes navigation at ten, wings and all.\u201d ${RB.officerSays(RB.serviceRack('army', n.seed ?? staff('cmdt').seed, { rank: 3, instructor: true }), 'army').replace(/^\u201cFrom the top\./, '\u201cMine, from the top.')}`;
        continue;
      }
      if (k === 'how') {
        const wants = [!c.clock && 'the Hall clock has stood at twenty past four since the storm cracked its escapement', !c.coats && 'the first-years drill in the rain in their tunics because there are no greatcoats for them', 'we turn away one in three of those who pass the examination for want of places'].filter(Boolean);
        line = `\u201c${c.roll} cadets in four companies, ${Math.round(c.roll / 3.7)} of them in their first year. They are as good a year as I have had. ${capFirst(wants.join('; '))}.${c.scholar ? ` Your bursary cadet, ${c.scholar.name}, is ${c.scholar.done ? 'out and commissioned' : 'doing well'}.` : ''}\u201d`;
      } else if (k === 'clock') {
        if ((s.cash || 0) < 240) { line = `\u201cThat is kind, but the clockmaker wants ${fmt(240)}, and your purse is lighter than that just now.\u201d`; continue; }
        s.cash -= 240; c.clock = 1; bus.emit('sfx', 'coin'); C.log(`Paid ${fmt(240)} to mend the Hall clock at the Military College.`, 'money'); C.nudge('approval', 0.1, 0, 100);
        line = '\u201cThe clockmaker will be up the tower this week. The whole College sets its watch by that clock; the cadets will notice before I tell them.\u201d';
      } else if (k === 'clockwd') { c.clockDue = s.day + 5 + Math.floor(Math.random() * 10); c.clockOk = Math.random() < 0.6; line = '\u201cI will write it up for the Secretary of War with your name on it. The Department moves when it moves.\u201d'; }
      else if (k === 'coats') {
        if ((s.cash || 0) < 660) { line = `\u201cA hundred and ten greatcoats at six guilders: ${fmt(660)}. That is more than you have about you, I think.\u201d`; continue; }
        s.cash -= 660; c.coats = 1; bus.emit('sfx', 'coin'); C.log(`Paid ${fmt(660)} for greatcoats for the first-year cadets at the Military College.`, 'money'); C.nudge('approval', 0.15, 0, 100); if (OUT) OUT.key = '';
        line = '\u201cThe tailors in Esopus have the cloth. They will be on parade in them by the next wet day, and they will not forget who sent them.\u201d';
      } else if (k === 'coatswd') { c.coatsDue = s.day + 7 + Math.floor(Math.random() * 12); c.coatsOk = Math.random() < 0.55; line = '\u201cStores may have them. I will put it in writing, with your name on it.\u201d'; }
      else if (k === 'bursary') {
        if ((s.cash || 0) < 300) { line = `\u201cThree hundred guilders keeps a cadet for the three years. When you have it to spare, I have the name ready.\u201d`; continue; }
        const st = (G.seed.states || [])[Math.floor(Math.random() * Math.max(1, (G.seed.states || []).length))]?.n || 'Nieuw Oranje', fem = Math.random() < 0.3, nm = nameOf(Math.floor(Math.random() * 1e6), fem);
        const place = ['with the Sword of Honour', 'first in the order of merit', 'in the top ten of the year', 'into the engineers'][Math.floor(Math.random() * 4)];
        s.cash -= 300; c.scholar = { name: nm.full, state: st, day: s.day, grad: s.day + 40 + Math.floor(Math.random() * 30), place, done: false };
        bus.emit('sfx', 'coin'); C.log(`A bursary at the Military College: Cadet ${nm.full} of ${st}, kept for three years (${fmt(300)}).`, 'money');
        line = `\u201cThen it is ${nm.full}, from ${st}: passed the examination near the top, and would have gone back to the ${['quarry', 'mill', 'ferry', 'farm'][Math.floor(Math.random() * 4)]} for want of the keep. I shall tell ${fem ? 'her' : 'him'} tonight. ${fem ? 'She' : 'He'} will want to write to you.\u201d`;
      } else if (k === 'salute') { after = 'salute'; break; }
      else if (k === 'navy') { const N2 = navalOf(G), T = classicTeams(G, s.league?.season || 1); line = `\u201c${N2.superintendent.rank} ${N2.superintendent.name} has ${N2.roll} midshipmen down at the river mouth, in navy and gold, and he thinks they can play. ${seriesLine(G)}. ${rivalryBeat(G, T)}. We meet at the Kings Bend Ground at mid-season and again before the League final.\u201d`; }
      else if (k === 'midshipman') line = `\u201cFor the Navy? Well, they are still the Republic\u2019s. ${endowMidshipman(G)}\u201d`;
      else line = '\u201cTo lead men without wasting them. In the Hall: maps and the compass, first aid, supply, orders, and the laws of war, every weekday. On the square: drill, which is not for show; it is how a body of men learns to move as one when it is frightened. Behind the Hall, the assault course, against the clock. And character, which nobody can lecture.\u201d';
    }
  } finally { G.ui.endTalk(); } });
  if (after === 'salute') await reviewScene(G);
}

// ------------------------------------------------------------------ the march past: from the saluting base
// a film's screen for the march past: the panels away, the toasts and the called words kept
function cine(on) {
  if (!document.getElementById('cineCss')) { const st = document.createElement('style'); st.id = 'cineCss'; st.textContent = 'body.cine #hud>:not(#toasts):not(#subtitle){display:none!important}'; document.head.append(st); }
  document.body.classList.toggle('cine', on);
}
async function reviewScene(G) {
  const SQ = () => OUT?.squad; if (!SQ()) { G.ui.toast('There is no squad on the square just now.', 4000); return; }
  const C = G.career, s = C.s, c = collegeOf(G), b = INFO.base, head = G.isHead;
  // the head of state may take the salute in the regalia of the office: the laurel or the crown, or as they are
  if (head) { const L = (s.look?.length ? s.look : G.seed.you.look).slice(), on = L[22] === 9 || L[22] === 10;
    const ch = [{ t: on ? 'As I am' : 'As I am, bare-headed', k: 0 }]; if (L[22] !== 9) ch.push({ t: 'In the golden laurel', k: 9 }); if (L[22] !== 10) ch.push({ t: 'Crowned', k: 10 }); if (on) ch.push({ t: 'Bare-headed', k: -1 });
    const r = await G.ui.say({ name: 'The saluting base', role: 'The Military College', line: `The Commandant waits on the steps. The ${G.headTitle} takes the salute: in the regalia of the office, if you choose.`, choices: ch }); G.ui.endTalk();
    const k = ch[r]?.k; if (k) { L[22] = k > 0 ? k : 0; s.look = L; G.restyle?.(L); } }
  await G.ui.fade(true, 350);
  G.teleport(b.x, b.y + 0.05, b.z - 0.4, 0); G.player.state = 'locked';
  // the squad brought round to the start of the long side, marching
  { const Q = SQ(); if (!Q) { G.player.state = 'walk'; await G.ui.fade(false, 300); return; } Q.s = ROUTE.segs[7].s0 - 1.5; Q.v = 1.45; Q.want = 1.45; Q.phase = 'march'; Q.eyes = null; Q.eyesOn = null; Q.review = { passed: false }; Q.t = 0; Q.lap = 0; }
  if (OUT.cmdt) { OUT.cmdt.pos.set(b.x + 2.2, b.y, b.z - 0.2); OUT.cmdt.onAir.look = null; }
  cine(true);
  const shot = (o, d = 0.01) => G.camRig.setShot(o, d);
  // each cut waits on the squad itself, in the game's own time, so the camera is where they are on any machine
  const wait = (f, sec) => { const g0 = GT, t0 = performance.now(); return new Promise((res) => { const k = () => { if (!SQ() || f() || GT - g0 > sec || performance.now() - t0 > sec * 1000 + 60000) return res(); setTimeout(k, 50); }; k(); }); };
  const hold = (sec) => wait(() => false, sec), lead = () => routeAt(SQ()?.s ?? 0, {});
  const middle = (s, dt) => { const Q = SQ(); if (!Q) return; const p = routeAt(Q.s - 2.9, {}), k = 1 - Math.exp(-dt * 3); s.look.x += (p.x - s.look.x) * k; s.look.z += (p.z - s.look.z) * k; };
  // 1: up the east side and round the corner, the end of the Hall behind them
  shot({ pos: V3(626, 2.3, -106.5), look: V3(641, 1.7, -121), fov: 44 });
  await G.ui.fade(false, 500);
  G.ui.toast(head ? `The ${G.headTitle} takes the salute. The squad comes round from the east side of the square.` : 'You watch from the saluting base, beside the Commandant.', 5000);
  await wait(() => { const p = lead(); return p.tz === 0 && p.tx < 0 && p.x < 634; }, 14);
  // 2: from the end of the landing: you and the Commandant on the left, the squad coming along the front on the right
  shot({ pos: V3(b.x - 3.5, b.y + 1.6, b.z + 1.6), look: V3(b.x + 16.4, 1.8, b.z - 0.7), fov: 46 }, 1.2);
  await wait(() => SQ()?.eyes === 'right', 12);
  if (head) G.player.saluteT = 7;   // the hand to the brow as the heads turn, until they have passed
  // 3: low and ahead of them, as the heads turn
  shot({ pos: V3(b.x - 5.5, 1.25, -123.2), look: V3(b.x + 6, 1.5, -125.5), fov: 38 });
  await wait(() => lead().x < b.x + 1, 12);
  // 4: from the base itself, every face turned to you as they pass
  shot({ pos: V3(b.x, b.y + 1.62, b.z + 0.5), look: V3(b.x + 4, 1.55, -125.5), fov: 46, follow: middle }, 0.6);
  await wait(() => SQ()?.review?.passed, 24);
  await hold(1.2);
  // 5: high and wide: the square, the base and the Hall, the squad marching off
  shot({ pos: V3(b.x + 11, 7.5, b.z + 27.5), look: V3(b.x - 7, 4, b.z + 9.6), fov: 50 }, 1.6);
  await hold(3.2);
  await G.ui.fade(true, 350);
  if (SQ()) SQ().review = null; G.camRig.clearShot(0.01); cine(false); G.player.state = 'walk';
  await G.ui.fade(false, 400);
  const wk = Math.floor(s.day / 7);
  C.log(head ? `Took the salute at the Military College: a squad of the first year marched past the saluting base.` : 'Watched the drill at the Military College from the saluting base.', 'town');
  if (s.office && s.office !== 'none' && c.wk !== wk) { c.wk = wk; C.nudge('approval', head ? 0.3 : 0.15, 0, 100); C.wire(head ? `The ${G.headTitle}${({ 9: ', in the golden laurel,', 10: ', crowned,' })[G.career.s.look?.[22]] || ''} takes the salute at the Military College on the River Road` : 'A visitor from the Capitol watches the cadets drill at the Military College', 'The Commonwealth Courier'); }
  G.ui.toast(head ? 'The Commandant: \u201cThey will talk about that for a week.\u201d' : 'The Commandant: \u201cNot bad, for March.\u201d They are not bad at all.', 5000);
}

// ------------------------------------------------------------------ the lecture theatre
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, cx: c.getContext('2d'), tex: t, w, h }; }
function mat(M, k, o) { if (!M[k]) { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = 1; m.name = k; M[k] = m; } return k; }
// the ground of the wall map and the sand table: three hills, a ridge, and the river's valley
function ground(u, v) {
  const g = (x, y, a, b, h) => h * Math.exp(-((u - x) ** 2) / a - ((v - y) ** 2) / b);
  let h = 40 + g(0.24, 0.3, 0.012, 0.02, 95) + g(0.68, 0.22, 0.02, 0.012, 120) + g(0.55, 0.72, 0.016, 0.01, 70) + g(0.86, 0.7, 0.006, 0.03, 60) + g(0.1, 0.8, 0.01, 0.01, 40);
  const rv = Math.abs(v - (0.52 + 0.12 * Math.sin(u * 5.2))); h -= 32 * Math.exp(-(rv * rv) / 0.004);
  return Math.max(4, h);
}
const RIVER = (u) => 0.52 + 0.12 * Math.sin(u * 5.2);
function paintMap(cx, w, h) {
  const mL = 60, mT = 58, mR = 40, mB = 50, gw = w - mL - mR, gh = h - mT - mB, E0 = 44, N0 = 34, NE = 10, NN = 6;
  cx.fillStyle = '#efe8d6'; cx.fillRect(0, 0, w, h);
  const px = (u) => mL + u * gw, py = (v) => mT + v * gh;
  // woods
  cx.fillStyle = '#cfe0b0'; for (const [u, v, r] of [[0.2, 0.28, 0.09], [0.62, 0.18, 0.07], [0.78, 0.82, 0.08], [0.4, 0.86, 0.06]]) { cx.beginPath(); cx.ellipse(px(u), py(v), r * gw, r * gh * 1.2, 0.3, 0, 7); cx.fill(); }
  // contours every 10 m, every fifth heavier
  const S = 3, cols = Math.floor(gw / S), rows = Math.floor(gh / S), hv = [];
  for (let j = 0; j <= rows; j++) { hv[j] = []; for (let i = 0; i <= cols; i++) hv[j][i] = ground(i / cols, j / rows); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = Math.floor(hv[j][i] / 10), b = Math.floor(hv[j][i + 1] / 10), c2 = Math.floor(hv[j + 1][i] / 10);
    if (a !== b || a !== c2) { const idx = Math.max(a, b, c2) % 5 === 0; cx.fillStyle = idx ? '#8a5a2b' : '#b88a55'; cx.fillRect(mL + i * S, mT + j * S, idx ? 2.4 : 1.6, idx ? 2.4 : 1.6); }
  }
  // the river, and the road along it with its bridge
  cx.strokeStyle = '#5d8fc2'; cx.lineWidth = 7; cx.beginPath(); for (let i = 0; i <= 100; i++) { const u = i / 100; i ? cx.lineTo(px(u), py(RIVER(u))) : cx.moveTo(px(u), py(RIVER(u))); } cx.stroke();
  cx.strokeStyle = '#b5523b'; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(px(0), py(0.93)); cx.bezierCurveTo(px(0.3), py(0.9), px(0.6), py(0.97), px(1), py(0.9)); cx.stroke();
  const bu = (52.5 - E0) / NE, bv = 1 - (38.5 - N0) / NN;   // the bridge in square 5238
  cx.beginPath(); cx.moveTo(px(bu), py(1)); cx.lineTo(px(bu), py(bv - 0.08)); cx.stroke();
  cx.strokeStyle = '#2b2b2b'; cx.lineWidth = 2; cx.strokeRect(px(bu) - 9, py(RIVER(bu)) - 7, 18, 14);
  // the church at 485 362: a cross in a circle
  const cu = (48.5 - E0) / NE, cvv = 1 - (36.2 - N0) / NN; cx.strokeStyle = '#1d1d1d'; cx.lineWidth = 2; cx.beginPath(); cx.arc(px(cu), py(cvv), 7, 0, 7); cx.stroke(); cx.beginPath(); cx.moveTo(px(cu), py(cvv) - 11); cx.lineTo(px(cu), py(cvv) + 11); cx.moveTo(px(cu) - 7, py(cvv) - 3); cx.lineTo(px(cu) + 7, py(cvv) - 3); cx.stroke();
  // the grid, a kilometre a square, numbered round the edge
  cx.strokeStyle = 'rgba(30,30,30,.75)'; cx.lineWidth = 1.3; cx.fillStyle = '#222'; cx.font = '600 17px Georgia, serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (let i = 0; i <= NE; i++) { const x = px(i / NE); cx.beginPath(); cx.moveTo(x, py(0)); cx.lineTo(x, py(1)); cx.stroke(); cx.fillText(String(E0 + i), x, py(1) + 18); cx.fillText(String(E0 + i), x, py(0) - 14); }
  for (let j = 0; j <= NN; j++) { const y = py(1 - j / NN); cx.beginPath(); cx.moveTo(px(0), y); cx.lineTo(px(1), y); cx.stroke(); cx.fillText(String(N0 + j), px(0) - 24, y); cx.fillText(String(N0 + j), px(1) + 20, y); }
  cx.font = 'italic 15px Georgia, serif'; cx.fillStyle = '#3a2f20';
  cx.fillText('River Road', px(0.18), py(0.955)); cx.fillText('Esopus \u2192', px(0.93), py(0.86)); cx.fillText('The College', px(0.36), py(0.8)); cx.fillRect(px(0.33), py(0.82), 16, 10);
  cx.font = '600 16px Georgia, serif'; cx.textAlign = 'left'; cx.fillStyle = '#2a2116';
  cx.fillText('SHEET 7 \u00b7 THE RIVER COUNTRY \u00b7 1:50,000 \u00b7 CONTOURS EVERY 10 METRES', 14, 22);
  cx.font = 'italic 14px Georgia, serif'; cx.fillText('Magnetic north lies 4\u00b0 west of grid north', 14, 42);
}
function paintPortrait(cx, w, h, seed) {
  const r = rng('portrait' + seed); cx.fillStyle = '#2b2219'; cx.fillRect(0, 0, w, h);
  const g = cx.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h * 0.4, w * 0.7); g.addColorStop(0, '#5a4630'); g.addColorStop(1, '#1d1610'); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  cx.fillStyle = '#1c2236'; cx.beginPath(); cx.ellipse(w / 2, h * 0.95, w * 0.42, h * 0.38, 0, 0, 7); cx.fill();
  cx.fillStyle = '#c69a6e'; cx.beginPath(); cx.ellipse(w / 2, h * 0.42, w * 0.15, h * 0.15, 0, 0, 7); cx.fill();
  cx.fillStyle = r() < 0.5 ? '#3b2a1c' : '#9a9590'; cx.beginPath(); cx.ellipse(w / 2, h * 0.33, w * 0.16, h * 0.08, 0, Math.PI, 0); cx.fill();
  cx.fillStyle = '#b08a3a'; for (let i = 0; i < 3; i++) cx.fillRect(w * 0.36 + i * 10, h * 0.72, 6, 10);
}
function buildRoom(G) {
  if (RM) return RM;
  const M = G.M, B = new Builder(G.phys, M), P = G.phys;
  const wall = mat(M, 'cl:wall', { color: 0xd9cfb8, roughness: 0.92 }), panel = mat(M, 'cl:panel', { color: 0x4a3322, roughness: 0.6 }), day = mat(M, 'cl:day', { color: 0xdfe8ee, emissive: 0xe8f0f4, emissiveIntensity: 1.05, roughness: 0.2 });
  // the shell
  B.box(X0 - 0.3, -0.3, Z0 - 0.3, X1 + 0.3, 0, Z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });
  B.box(X0 - 0.3, H, Z0 - 0.3, X1 + 0.3, H + 0.3, Z1 + 0.3, 'ceiling', { cast: false });
  B.box(X0 - 0.3, 0, Z0 - 0.3, X1 + 0.3, H, Z0, wall, { tag: 'wall' });
  B.box(X0 - 0.3, 0, Z0, X0, H, Z1, wall, { tag: 'wall' });
  const WZ = [Z0 + 4, Z0 + 9.5, Z0 + 15], ww = 2.0, wy0 = 1.6, wy1 = 5.2;
  B.box(X1, 0, Z0, X1 + 0.3, wy0, Z1, wall, { tag: 'wall' }); B.box(X1, wy1, Z0, X1 + 0.3, H, Z1, wall, { tag: 'wall' });
  { let z = Z0; for (const wz of WZ) { B.box(X1, wy0, z, X1 + 0.3, wy1, wz - ww / 2, wall, { tag: 'wall' }); z = wz + ww / 2; } B.box(X1, wy0, z, X1 + 0.3, wy1, Z1, wall, { tag: 'wall' }); }
  for (const wz of WZ) {
    B.box(X1 + 0.14, wy0, wz - ww / 2, X1 + 0.18, wy1, wz + ww / 2, day, { collide: true, cast: false });
    B.box(X1 - 0.12, wy0 - 0.08, wz - ww / 2 - 0.05, X1 + 0.02, wy0 - 0.02, wz + ww / 2 + 0.05, 'white', { collide: false });
    B.box(X1 + 0.1, wy0, wz - 0.03, X1 + 0.14, wy1, wz + 0.03, 'white', { collide: false, cast: false });
    for (const y of [wy0 + (wy1 - wy0) / 3, wy0 + (wy1 - wy0) * 2 / 3]) B.box(X1 + 0.1, y - 0.025, wz - ww / 2, X1 + 0.14, y + 0.025, wz + ww / 2, 'white', { collide: false, cast: false });
  }
  // the back wall, at the gallery, with its door
  B.box(X0 - 0.3, 0, Z1, CO.x - 0.9, H, Z1 + 0.3, wall, { tag: 'wall' }); B.box(CO.x + 0.9, 0, Z1, X1 + 0.3, H, Z1 + 0.3, wall, { tag: 'wall' }); B.box(CO.x - 0.9, 0, Z1, CO.x + 0.9, GAL, Z1 + 0.3, wall, { tag: 'wall' }); B.box(CO.x - 0.9, GAL + 2.5, Z1, CO.x + 0.9, H, Z1 + 0.3, wall, { tag: 'wall' });
  B.box(CO.x - 0.9, GAL, Z1 + 0.04, CO.x + 0.9, GAL + 2.5, Z1 + 0.12, 'woodDark', { tag: 'wall' });
  B.box(CO.x - 1.05, GAL, Z1 - 0.06, CO.x - 0.9, GAL + 2.65, Z1, 'white', { collide: false }); B.box(CO.x + 0.9, GAL, Z1 - 0.06, CO.x + 1.05, GAL + 2.65, Z1, 'white', { collide: false }); B.box(CO.x - 1.05, GAL + 2.5, Z1 - 0.06, CO.x + 1.05, GAL + 2.65, Z1, 'white', { collide: false });
  // panelling to the dado all round; a cornice
  for (const [a, b, c, d] of [[X0, Z0, X1, Z0 + 0.04], [X0, Z0, X0 + 0.04, Z1], [X0, Z1 - 0.04, X1, Z1]]) { B.box(a, 0, b, c, 1.3, d, panel, { collide: false, cast: false }); B.box(a - 0.01, 1.3, b - 0.01, c + 0.01, 1.36, d + 0.01, 'woodDark', { collide: false, cast: false }); B.box(a, H - 0.22, b, c, H, d, 'white', { collide: false, cast: false }); }
  // the dais, the tiers rising to the gallery at the back
  B.box(X0, 0, Z0, X1, DAIS, Z0 + 3.2, 'wood', { tag: 'floor', cast: false }); B.box(X0, DAIS - 0.03, Z0 + 3.18, X1, DAIS, Z0 + 3.22, 'woodDark', { collide: false, cast: false });
  for (let i = 1; i <= 4; i++) B.box(X0, 0, rowZ(i), X1, tierY(i), Z1, 'wood', { tag: 'floor', cast: false });
  B.box(X0, 0, rowZ(5), X1, GAL, Z1, 'wood', { tag: 'floor', cast: false });
  for (let i = 1; i <= 5; i++) B.box(X0, (i < 5 ? tierY(i) : GAL) - 0.04, rowZ(i) - 0.02, X1, i < 5 ? tierY(i) : GAL, rowZ(i) + 0.02, 'woodDark', { collide: false, cast: false });
  // a rail along the gallery's edge
  B.box(X0 + 0.5, GAL + 0.9, rowZ(5) + 0.05, CO.x - 1.4, GAL + 0.96, rowZ(5) + 0.12, 'woodDark', { collide: false }); B.box(CO.x + 1.4, GAL + 0.9, rowZ(5) + 0.05, X1 - 0.5, GAL + 0.96, rowZ(5) + 0.12, 'woodDark', { collide: false });
  for (let x = X0 + 0.6; x < X1 - 0.4; x += 0.9) if (Math.abs(x - CO.x) > 1.4) B.box(x - 0.025, GAL, rowZ(5) + 0.06, x + 0.025, GAL + 0.9, rowZ(5) + 0.11, 'woodDark', { collide: false, cast: false });
  P.addBox(X0, GAL, rowZ(5), CO.x - 1.4, GAL + 1, rowZ(5) + 0.15, 'rail'); P.addBox(CO.x + 1.4, GAL, rowZ(5), X1, GAL + 1, rowZ(5) + 0.15, 'rail');
  // the rows: a long desk with a panel in front, and the chairs behind it
  const deskW = mat(M, 'cl:desk', { color: 0x6b4a2c, roughness: 0.55 }), seats = [];
  for (let i = 0; i < 5; i++) {
    const y = tierY(i), z = rowZ(i);
    B.box(CO.x - 6.7, y + 0.72, z + 0.25, CO.x + 6.7, y + 0.77, z + 0.8, deskW, { collide: false });
    B.box(CO.x - 6.7, y, z + 0.22, CO.x + 6.7, y + 0.72, z + 0.27, deskW, { collide: false });
    P.addBox(CO.x - 6.7, y, z + 0.22, CO.x + 6.7, y + 0.77, z + 0.8, 'desk');
    for (const sx of SEATX) {
      const x = CO.x + sx; B.instance('cl:chair', FURN.chair, 'woodDark', x, y, z + 1.35, Math.PI);
      seats.push({ x, y: y + 0.46, foot: y, z: z + 1.35, yaw: Math.PI, kind: 'lecture', lecture: 'college', taken: null, row: i });
    }
  }
  // the blackboard, the wall map, the clock; the lectern and the instructor's desk on the dais
  const bx0 = CO.x - 6.2, bx1 = CO.x + 0.8, by0 = DAIS + 1.0, by1 = DAIS + 3.0;
  B.box(bx0 - 0.1, by0 - 0.1, Z0, bx1 + 0.1, by1 + 0.1, Z0 + 0.06, 'woodDark', { collide: false });
  B.box(bx0, by0 - 0.14, Z0, bx1, by0 - 0.1, Z0 + 0.14, 'woodDark', { collide: false });
  const BD = canvasTex(1024, 292); const bmesh = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0, by1 - by0), new THREE.MeshStandardMaterial({ map: BD.tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: BD.tex, emissiveIntensity: 0.06 }));
  bmesh.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, Z0 + 0.065); B.extra.push(bmesh);
  const MP = canvasTex(1024, 672); paintMap(MP.cx, 1024, 672);
  const mx0 = CO.x + 1.9, mx1 = CO.x + 7.6, my0 = DAIS + 0.75, my1 = my0 + (mx1 - mx0) * 672 / 1024;
  const mmesh = new THREE.Mesh(new THREE.PlaneGeometry(mx1 - mx0, my1 - my0), new THREE.MeshStandardMaterial({ map: MP.tex, roughness: 0.85 })); mmesh.position.set((mx0 + mx1) / 2, (my0 + my1) / 2, Z0 + 0.05); B.extra.push(mmesh);
  B.box(mx0 - 0.08, my0 - 0.08, Z0, mx1 + 0.08, my1 + 0.08, Z0 + 0.04, 'woodDark', { collide: false });
  const CK = canvasTex(256, 256); { const c = CK.cx; c.fillStyle = '#f6f1e4'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#2a2018'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#2a2018'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.fillRect(128 + Math.sin(a) * 100 - 3, 128 - Math.cos(a) * 100 - 9, 6, 18); } }
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.32, 40), new THREE.MeshStandardMaterial({ map: CK.tex, roughness: 0.5 })); face.position.set((bx0 + bx1) / 2, by1 + 0.75, Z0 + 0.05); B.extra.push(face);
  const hand = (len, wd) => { const g = new THREE.BoxGeometry(wd, len, 0.01); g.translate(0, len / 2 - 0.03, 0); const m = new THREE.Mesh(g, M.iron); m.position.set((bx0 + bx1) / 2, by1 + 0.75, Z0 + 0.065); B.extra.push(m); return m; };
  const hands = [hand(0.18, 0.025), hand(0.26, 0.016)];
  { const lx = CO.x - 2.8, lz = Z0 + 2.3; B.box(lx - 0.3, DAIS, lz - 0.22, lx + 0.3, DAIS + 1.05, lz + 0.22, 'woodDark'); const top = new THREE.BoxGeometry(0.7, 0.05, 0.5); top.rotateX(0.35); top.translate(lx, DAIS + 1.15, lz + 0.02); B.addGeo(top, 'woodDark', true); }
  B.instance('desk', FURN.desk, 'walnut', CO.x + 5, DAIS, Z0 + 2.0, 0); P.addBox(CO.x + 4.42, DAIS, Z0 + 1.67, CO.x + 5.58, DAIS + 0.8, Z0 + 2.33, 'desk');
  B.instance('chair', FURN.chair, 'woodDark', CO.x + 5, DAIS, Z0 + 1.35, 0);
  // the sand table, below the dais: the same ground as the wall map, modelled, with the river and blocks for units
  { const tx = CO.x - 1.5, tz = Z0 + 4.6, tw = 3.4, td = 1.8;
    B.box(tx - tw / 2 - 0.1, 0, tz - td / 2 - 0.1, tx + tw / 2 + 0.1, 0.82, tz + td / 2 + 0.1, 'woodDark');
    const g = new THREE.PlaneGeometry(tw, td, 56, 30); g.rotateX(-Math.PI / 2); const pos = g.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) { const u = (pos.getX(i) + tw / 2) / tw, v = (pos.getZ(i) + td / 2) / td, hh = ground(u, v); pos.setY(i, 0.86 + hh * 0.0012); const river = Math.abs(v - RIVER(u)) < 0.025; const c = river ? [0.3, 0.45, 0.62] : hh > 120 ? [0.55, 0.46, 0.34] : hh > 80 ? [0.5, 0.55, 0.34] : [0.38, 0.52, 0.3]; col.push(...c); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.translate(tx, 0, tz);
    const tm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); tm.receiveShadow = true; B.extra.push(tm);
    for (const [u, v, red] of [[0.3, 0.35, 1], [0.34, 0.4, 1], [0.7, 0.3, 0], [0.74, 0.26, 0], [0.5, 0.78, 1]]) B.box(tx - tw / 2 + u * tw - 0.04, 0.86 + ground(u, v) * 0.0012, tz - td / 2 + v * td - 0.03, tx - tw / 2 + u * tw + 0.04, 0.86 + ground(u, v) * 0.0012 + 0.05, tz - td / 2 + v * td + 0.03, red ? 'fabricRed' : 'fabricBlue', { collide: false, cast: false });
  }
  // portraits of past commandants down the west wall, and two colours on their poles at the front
  for (let k = 0; k < 4; k++) {
    const z = Z0 + 6 + k * 4, PT = canvasTex(160, 210); paintPortrait(PT.cx, 160, 210, k); PT.tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.25), new THREE.MeshStandardMaterial({ map: PT.tex, roughness: 0.7 })); m.position.set(X0 + 0.07, 3.6, z); m.rotation.y = Math.PI / 2; B.extra.push(m);
    B.box(X0 + 0.02, 2.9, z - 0.57, X0 + 0.07, 4.3, z + 0.57, 'gold', { collide: false, cast: false });
    B.box(X0 + 0.05, 2.7, z - 0.18, X0 + 0.08, 2.78, z + 0.18, 'brass', { collide: false, cast: false });
  }
  { const FL = canvasTex(256, 180), c = FL.cx; c.fillStyle = '#4a2463'; c.fillRect(0, 0, 256, 180); c.strokeStyle = '#d8b54a'; c.lineWidth = 26; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 180); c.moveTo(256, 0); c.lineTo(0, 180); c.stroke(); FL.tex.needsUpdate = true;
    const fm = new THREE.MeshStandardMaterial({ map: FL.tex, roughness: 0.8, side: THREE.DoubleSide });
    for (const x of [X0 + 0.7, X1 - 0.7]) { const p = new THREE.CylinderGeometry(0.03, 0.035, 3.2, 8); p.translate(x, DAIS + 1.6, Z0 + 0.7); B.addGeo(p, 'woodDark', true); const s = new THREE.SphereGeometry(0.06, 8, 6); s.translate(x, DAIS + 3.25, Z0 + 0.7); B.addGeo(s, 'gold', false);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.78), fm); f.position.set(x + (x < CO.x ? 0.58 : -0.58), DAIS + 2.7, Z0 + 0.7); B.extra.push(f); }
  }
  // lamps and daylight
  for (const [x, z] of [[-4, -6], [4, -6], [-4, 0], [4, 0], [-4, 6], [4, 6]]) { const g = new THREE.SphereGeometry(0.2, 14, 10); g.translate(CO.x + x, H - 0.9, CO.z + z); B.addGeo(g, 'lampGlow', false); const c = new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4); c.translate(CO.x + x, H - 0.45, CO.z + z); B.addGeo(c, 'iron', false); B.light(CO.x + x, H - 1.05, CO.z + z, 0xffe2b8, 10, 10, ROOM); }
  for (const wz of WZ) B.light(X1 - 0.8, 3.2, wz, 0xe6eef6, 14, 10, ROOM);
  B.room(ROOM, 'The Lecture Theatre', 'The Military College', X0, Z0, X1, Z1 + 0.3, -1, H + 0.5, { indoor: true, reverb: 0.35, surface: 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  const auto = B.autoSeats || [];
  const visitorSeat = { x: CO.x + 6.2, y: GAL + 0.46, foot: GAL, z: Z1 - 1.3, yaw: Math.PI, kind: 'chair', lecture: 'college', gallery: 1, taken: null };
  (G.extraSeats ||= []).push(...seats, visitorSeat);   // any free chair in the rows, and the visitor's: sit, and if there is a lecture on you are in it
  B.instance && null;
  const deskSeat = auto.find((q) => Math.abs(q.x - (CO.x + 5)) < 0.2 && q.z < Z0 + 1.8) || { x: CO.x + 5, y: DAIS + 0.46, z: Z0 + 1.35, yaw: 0, kind: 'desk' };
  deskSeat.kind = 'desk';
  G.director?.spots.push(
    { kind: 'collegex', x: CO.x, y: GAL + 1.1, z: Z1 - 0.7, r: 1.3, room: ROOM, label: 'Out to the square' },
    { kind: 'collegelesson', x: visitorSeat.x, y: GAL + 1.1, z: visitorSeat.z - 0.6, r: 1.3, room: ROOM, label: 'Sit in on the lecture' },
    { kind: 'collegeboard', x: CO.x - 2.4, y: DAIS + 1.1, z: Z0 + 3.4, r: 1.6, room: ROOM, label: 'Read the board and the map' });
  RM = { seats, visitorSeat, deskSeat, board: BD, hands, door: { x: CO.x, y: GAL + 0.05, z: Z1 - 1.3, yaw: Math.PI } };
  // a chair for the visitor at the back of the gallery
  { const B2 = new Builder(G.phys, M); B2.instance('cl:vchair', FURN.chair, 'leather', visitorSeat.x, GAL, visitorSeat.z, Math.PI); const m2 = B2.finish(G.scene); G.zones?.zoneOut.push(...m2); }
  return RM;
}
function paintBoard(lines, title, date) { paintChalk(RM.board, lines, title, date, { rows: 5, size: 30 }); }
function roomClock(G) { if (!RM) return; const m = ((G.clock.minute % 1440) + 1440) % 1440; RM.hands[0].rotation.z = -((m / 60) % 12) / 12 * Math.PI * 2; RM.hands[1].rotation.z = -(m % 60) / 60 * Math.PI * 2; }
function roomPeople(G) {
  const V = visit, S = RM, hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.lecture] || 'maps', T = staff(subj);
  const cn = courseNow(G, hrs.lecture || 9);
  const SD = staffDress(T, subj, { age: 0.38 + rng('ia' + subj)() * 0.2 });
  const t = G.cast.spawn({ id: 'college:instructor', name: T.full, title: `Instructor in ${TM.lower(G, cn?.title || SUBJECT_NAME[subj])}, the Military College${SD.svc === 'air' ? ', seconded from the Air Service' : ''}`, role: 'public', seed: T.seed, look: SD.look, party: 'IND', x: CO.x - 2.2, y: DAIS, z: Z0 + 2.0, tie: SD.tie });
  t.college = 'instructor'; t.call = T.call; t.subj = subj; t.rack = SD.rack; t.svc = SD.svc; V.teacher = t; V.people.push(t); t.onAir = { look: null, talk: 0 };
  if (hrs.lecture) { t.doing = 'lecturing'; t.script = { type: 'spot', key: 'college:instructor', x: CO.x - 2.2, y: DAIS, z: Z0 + 2.0, yaw: 0 }; t.placeAt(t.script); }
  else { const g = { type: 'seat', key: 'college:instructor', seat: S.deskSeat }; t.script = g; t.placeAt(g); t.doing = 'marking'; }
  V.cadets = [];
  if (!hrs.lecture) return;
  const r = rng('lecture:' + G.career.s.day + ':' + hrs.lecture), n = 20 + Math.floor(r() * 5), order = S.seats.map((_, i) => i).sort((a, b) => (hashStr('o' + a + G.career.s.day) % 97) - (hashStr('o' + b + G.career.s.day) % 97)).slice(0, n);
  for (const i of order) {
    const seat = S.seats[i]; seat.taken = null;
    const seed = 95000 + i * 13 + (G.career.s.day % 7) * 101, fem = (hashStr('cf' + seed) % 5) === 0, nm = nameOf(seed, fem);
    const k = G.cast.spawn({ id: 'college:cadet' + i, name: nm.full, title: 'A cadet of the Military College', role: 'public', seed, look: cadetDress(G, seed, fem), party: 'IND', x: seat.x, y: seat.foot, z: seat.z, tie: TIE });
    k.college = 'cadet'; k.rackSeed = seed; k.call = 'Cadet ' + nm.sur; k.doing = 'at a lecture'; k.script = { type: 'seat', key: 'college:cadet' + i, seat }; k.placeAt(k.script); k.onAir = { look: null, talk: 0 };
    V.cadets.push(k); V.people.push(k);
  }
}
export async function enterHall(G, sp) {
  const hrs = hoursNow(G);
  if (!hrs.open) { G.ui.toast(`The Hall of the Military College. ${hrs.why}`, 6000); return; }
  const S = buildRoom(G), p = G.player.body.pos;
  await G.ui.fade(true, 380);
  try {
    leaveHall(G, true);
    visit = G.inCollege = { out: { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw + Math.PI }, people: [], cadets: [] };
    const cn = hrs.lecture ? courseNow(G, hrs.lecture) : null;
    const room = G.B.rooms.find((r) => r.key === ROOM); if (room) room.sub = `The Military College \u00b7 ${hrs.lecture ? (cn?.title || SUBJECT_NAME[SUBJECT_BY_HOUR[hrs.lecture]]) : 'no lecture this hour'}`;
    G.teleport(S.door.x, S.door.y, S.door.z, Math.PI);
    roomPeople(G); roomClock(G);
    const subj = SUBJECT_BY_HOUR[hrs.lecture], dt = dateOf(G.career.s.day), T = TM.termOf(G.career.s.day), wk = cn?.weeks?.[T.week - 1];
    const les = subj && (!cn || cn.src !== 'model') ? pickLesson(G, subj) : null;
    paintBoard(wk ? [wk.t] : les ? les.board.slice(0, 1) : ['Orders for the day are on the board in the porch.'], cn ? `${cn.title}: week ${T.week}` : les ? `${SUBJECT_NAME[subj]}: ${les.t}` : 'The Military College', `${dt.weekday} ${dt.dom} ${dt.month}`);
    prepare(G);
  } catch (e) { console.warn('college hall', e); G.errors?.push(String(e?.stack || e)); }
  await sleep(250); await G.ui.fade(false, 500);
  G.ui.toast(hrs.lecture ? `The lecture theatre. ${visit?.teacher?.call || 'The instructor'} is at the board; the cadets do not turn round. Take any free chair in the rows, or the visitor\u2019s at the back of the gallery, and you are in the lecture.` : `The lecture theatre, empty but for ${visit?.teacher?.call || 'an instructor'} at the desk. ${hrs.why}`, 6500);
}
export function leaveHall(G, quiet) {
  if (!visit) return;
  if (lessonOn()) stopLesson(G, true);
  for (const n of visit.people) { try { if (n.seat) n.seat.taken = null; G.cast.remove(n); } catch (e) { n.placeAt?.({ type: 'gone', key: 'gone' }); } }
  const o = visit.out; visit = G.inCollege = null;
  if (!quiet) G.teleport(o.x, o.y, o.z, o.yaw);
}
export async function exitHall(G) { await G.ui.fade(true, 350); leaveHall(G); await sleep(200); await G.ui.fade(false, 450); }
export async function boardScene(G) {
  if (!visit) return;
  const hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.lecture], cn = hrs.lecture ? courseNow(G, hrs.lecture) : null, T = TM.termOf(G.career.s.day), wk = cn?.weeks?.[T.week - 1], les = subj && (!cn || cn.src !== 'model') ? pickLesson(G, subj) : null;
  const term = TM.current(G, 'college');
  const written = G.classroomBoard?.key === 'military-college' ? G.classroomBoard : null;
  const line = `${written ? `On the board from the last lecture: ${written.title}${written.date ? `, ${written.date}` : ''}. ${written.lines.join('. ')}${written.report.length ? ` The section report and instructor review: ${written.report.join('. ')}` : ''}. ` : cn ? `On the board: ${cn.title}, week ${T.week} of ${T.weeks}${wk ? `: ${wk.t}` : ''}. ` : les ? `On the board: ${SUBJECT_NAME[subj]}: ${les.t}. ${les.board.join('. ')}. ` : ''}${term ? `Pinned beside it, the term\u2019s courses: ${term.courses.map((x) => `${TM.hourName(x.h)}, ${x.title}`).join('; ')}. ` : ''}Beside it, the wall map: Sheet 7, the River Country, at one to fifty thousand, ruled in kilometre squares from easting 44 to 54 and northing 34 to 40, contours every ten metres. The river winds across it; a bridge carries the road over in square 5238, and a church stands at 485 362. In the margin: magnetic north lies four degrees west of grid north.`;
  const pages = written
    ? [`Last lecture: ${written.title}${written.date ? `, ${written.date}` : ''}.`, ...written.lines.map((text) => `Chalk: ${text}`), ...written.report.map((text) => `Section report: ${text}`),
      ...(term ? [`Pinned courses: ${term.courses.map((x) => `${TM.hourName(x.h)}, ${x.title}`).join('; ')}.`] : []),
      'Wall map: Sheet 7, the River Country, at one to fifty thousand, ruled in kilometre squares from easting 44 to 54 and northing 34 to 40, contours every ten metres. The river winds across it; a bridge carries the road over in square 5238, and a church stands at 485 362. In the margin, magnetic north lies four degrees west of grid north.']
    : [line];
  try {
    for (const [i, text] of pages.entries()) {
      const next = i < pages.length - 1, choice = await G.ui.say({ name: 'The board and the map', role: 'The lecture theatre', line: text, choices: next ? [{ t: 'Next line' }, { t: 'Step back' }] : [{ t: 'Step back' }] });
      if (!next || choice !== 0) break;
    }
  } finally { G.ui.endTalk(); }
}
function shotOf(kind, who) {
  const t = visit?.teacher;
  if (kind === 'teacher' && t) { const h = headOf(t); return { pos: V3(h.x + 1.1, h.y + 0.12, h.z + 2.6), look: V3(h.x, h.y - 0.08, h.z), fov: 34 }; }
  if (kind === 'board') return { pos: V3(CO.x - 2.6, 2.5, Z0 + 6.2), look: V3(CO.x - 2.6, DAIS + 2.0, Z0), fov: 46 };
  if (kind === 'pupil' && who) { const h = headOf(who), sx = who.pos.x > CO.x ? -1 : 1; return { pos: V3(h.x + sx * 1.1, h.y + 0.3, h.z - 1.5), look: V3(h.x, h.y - 0.05, h.z), fov: 36 }; }
  if (kind === 'class') return { pos: V3(CO.x + 6.4, 2.6, Z0 + 2.6), look: V3(CO.x - 1, 1.6, Z0 + 12), fov: 58 };
  return { pos: V3(CO.x - 7.2, GAL + 1.9, Z1 - 1), look: V3(CO.x, 1.6, Z0 + 1.6), fov: 52 };
}
// sitting down in the rows (or the visitor's chair) in a lecture hour puts you in the lecture, from where you sit
export async function sitLecture(G, seat) {
  if (!visit || lessonOn()) return;
  const hrs = hoursNow(G);
  if (!hrs.lecture || !visit.cadets.length) { G.ui.toast(`${hrs.why || 'No lecture this hour.'} You sit a while in the rows.`, 5000); return; }
  return lectureScene(G, seat);
}
export async function lectureScene(G, seat = null) {
  if (!visit || lessonOn()) return;
  const hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.lecture];
  if (!hrs.lecture || !subj || !visit.cadets.length) { G.ui.toast(hrs.why || 'No lecture this hour.', 5000); return; }
  const c = collegeOf(G), tag = G.career.s.day + ':' + hrs.lecture;
  if (c.heard === tag) { const nx = Object.keys(SUBJECT_BY_HOUR).map(Number).find((h) => h > hrs.lecture); G.ui.toast(`You have sat through this hour\u2019s lecture.${nx ? ` The next is at ${nx > 12 ? nx - 12 : nx}.` : ' That was the last today.'}`, 5000); return; }
  const I = instOf(G), t = visit.teacher, at = seat || RM.visitorSeat, still = () => visit && !lessonOn() && (!seat || (G.player.state === 'seat' && G.player.seat === seat));
  // this term's course for the hour, and today's lecture in it: written now by the instructor if it is not yet
  let course = null, les = null, live = false;
  // the written lecture is given a few seconds; if the instructor has not finished writing it, the standing lecture begins
  // at once (the hall never waits on the pen), and the written one goes on being prepared for the next time
  const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
  try {
    const term = await within(TM.decide(G, I, { fg: false }), 6000); course = term?.courses?.find((x) => x.h === hrs.lecture) || null;
    if (course?.src === 'model') {
      const tm = setTimeout(() => { if (still()) G.ui.toast(`${t.call} finds the place in the notes; the cadets open their books.`, 6000); }, 700);
      const r = await within(TM.session(G, I, course, { fg: false, who: t.call }), 9000); clearTimeout(tm); if (r) { les = r.les; live = r.live; }
    }
  } catch (e) { console.warn('lecture', e); }
  if (!still()) return;
  const standing = !les; if (standing) les = pickLesson(G, subj);
  const T = TM.termOf(G.career.s.day), cname = course && !standing ? course.title : SUBJECT_NAME[subj];
  const dt = dateOf(G.career.s.day), date = `${dt.weekday} ${dt.dom} ${dt.month}`, head = live ? `${cname} \u00b7 week ${T.week}` : `${SUBJECT_NAME[subj]}: ${les.t}`;
  les.live = live;
  const swap = course?.src === 'model' && standing ? ` In place of ${TM.lower(G, course.title)} today, the standing lecture.` : '';
  // an examination Friday: the results first, and the new ribbons are on from today
  const RS = RB.results(G.career.s.day, visit.cadets.map((k) => k.rackSeed), subj), who = RS ? visit.cadets.filter((k) => RS.passed.includes(k.rackSeed)).map((k) => k.call) : [];
  const res = !RS ? '' : ` First, the results of this week\u2019s examination in ${SUBJECT_NAME[subj].toLowerCase()}. ${who.length ? `${who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who[who.length - 1] : who[0]}: passed, and you wear the ${RS.ribbon} ribbon from today.` : 'Nobody in this room passed it this time.'}${RS.again ? ` ${RS.again === 1 ? 'One of you sits' : `${NUMW[RS.again] || RS.again} of you sit`} it again next term; see me after.` : ''}`;
  await runLesson(G, {
    title: `The Military College \u00b7 ${cname} \u00b7 ${live ? `Week ${T.week}: ` : ''}${les.t}`, les, teacher: t, pupils: visit.cadets, seat: at, eyes: !!seat && !seat.gallery,
    boardKey: 'military-college', boardTitle: head, boardDate: date,
    paint: (lines) => paintBoard(lines, head, date), shot: shotOf, centre: V3(CO.x, 1.6, Z0 + 10), key: 'lecture:' + subj,
    open: `Good ${hrs.hour < 12 ? 'morning' : 'afternoon'}, gentlemen and ladies. We have a visitor ${seat && !seat.gallery ? 'among you' : 'in the gallery'}; you will not turn round.${swap}${res} ${cname}${live ? `, week ${T.week}` : ''}: ${TM.lower(G, les.t)}.`,
    close: 'That is the hour. Notebooks away. Thank you for your attention, and you, our visitor, for yours.', bell: 'bugle',
    hands: 'Hands go up along the rows.', handsTag: 'The cadets', yes: (who) => `${who}?`, callOf: (k) => k.call || k.name,
    good: (who, why) => `Correct. ${why}`, notq: (who, why) => `No. ${why}`, visitor: 'Now, our visitor.', youRight: 'Correct.', youWrong: 'Not so.',
    section: { svc: 'army', no: `${'ABCD'[(hashStr('sec:' + subj) >>> 0) % 4]}-${1 + ((hashStr('sec:' + subj + ':' + Math.floor(G.career.s.day / 120)) >>> 0) % 6)}`, leader: visit.cadets[0] },
    chance: 0.8, onEnd: (l) => { recordLecture(G, l, subj, live ? course : null); if (course && (l.done || l.asked)) TM.attended(G, I, live ? course : { id: subj, title: SUBJECT_NAME[subj] }, l); },
  });
}
function recordLecture(G, l, subj, course) {
  const C = G.career, s = C.s, c = collegeOf(G);
  if (l.done) c.heard = s.day + ':' + Math.floor((((G.clock.minute % 1440) + 1440) % 1440) / 60);
  c.sat++; c.asked += l.asked; c.right += l.right; c.lessons.unshift({ d: s.day, subj, course: course?.title, t: l.les.t, right: l.right, asked: l.asked }); if (c.lessons.length > 30) c.lessons.length = 30;
  const me = (s.learned ||= { lessons: 0, right: 0, asked: 0, topics: {} }); me.lessons++; me.right += l.right; me.asked += l.asked; me.topics[l.les.t] = (me.topics[l.les.t] || 0) + 1;
  C.log(`Sat in on a lecture at the Military College: ${TM.lower(G, course?.title || SUBJECT_NAME[subj])} (${TM.lower(G, l.les.t)})${l.asked ? `, ${l.right} of ${l.asked} right` : ''}.`, 'town');
  const wk = Math.floor(s.day / 7);
  if (l.done && s.office && s.office !== 'none' && c.lwk !== wk) { c.lwk = wk; C.nudge('approval', 0.15, 0, 100); C.wire(`${G.isHead ? `The ${G.headTitle}` : 'A member of the Congress'} sits in on a lecture at the Military College, and is asked a question`, 'The Commonwealth Courier'); }
  if (!l.quiet) G.ui.toast(l.asked ? `${l.les.t}: ${l.right} of ${l.asked} right.` : `You slip out of the gallery. ${l.les.t} goes on without you.`, 5500);
}
async function instructorScene(G, n) {
  const hrs = hoursNow(G), c = collegeOf(G), subj = n.subj || 'maps';
  let line = `${n.call} looks up. \u201cA visitor. You are welcome. ${hrs.lecture ? 'I have them for the hour, but ask.' : 'They are on the square; I have marking.'}\u201d`;
  await faceTo(G, n, async (mouth) => { try {
    const seen = new Set();
    for (let g = 0; g < 6; g++) {
      mouth(line);
      const ch = [];
      if (!seen.has('subj')) ch.push({ t: `What do you teach them, in ${SUBJECT_NAME[subj].toLowerCase()}?`, k: 'subj' });
      if (!seen.has('them')) ch.push({ t: 'What are they like, this year?', k: 'them' });
      if (!seen.has('you')) ch.push({ t: 'How did you come to teach here?', k: 'you' });
      if (!seen.has('rib') && n.rack?.length) ch.push({ t: 'What are your ribbons for?', k: 'rib' });
      ch.push({ t: 'Thank you', k: 'bye' });
      const r = await G.ui.say({ name: n.name, role: n.title, line, choices: ch });
      const k = ch[r]?.k; if (!k || k === 'bye') break; seen.add(k);
      if (k === 'subj') {
        const term = await TM.decide(G, instOf(G)).catch(() => null), h = Object.keys(SUBJECT_BY_HOUR).map(Number).find((x) => SUBJECT_BY_HOUR[x] === subj) || 9, cn = term?.courses.find((x) => x.h === h), T = TM.termOf(G.career.s.day);
        if (cn && cn.src === 'model') { const W = await TM.syllabus(G, instOf(G), cn).catch(() => null), wk = W?.[T.week - 1], nx = W?.[T.week];
          line = `\u201cThis term, at ${TM.hourName(h)} every weekday: ${cn.title}. ${cn.blurb} We are in week ${T.week} of ${T.weeks}${wk ? `: ${TM.lower(G, wk.t)}` : ''}.${nx ? ` Next week, ${TM.lower(G, nx.t)}.` : ''} Come and sit in, if you like: any free chair. I will not go easy on you because you are a visitor.\u201d`; }
        else { const L = lessons(G)[subj].map((x) => TM.lower(G, x.t)), list = L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0];
          line = `\u201c${SUBJECT_NAME[subj]}, at ${TM.hourName(h)} every weekday: ${list}. The same few things, until they can do them cold and tired and in the dark. Nobody remembers a lecture under fire. They remember what they practised. Sit in, if you like: any free chair.\u201d`; }
      }
      else if (k === 'them') line = `\u201cQuick. Too quick, some of them: they want the answer before they have the question. ${c.right > 3 ? 'And we have had visitors in the gallery who answer as well as they do, which does them good to hear.' : 'The ones who say least often know most.'}\u201d`;
      else if (k === 'rib') line = RB.officerSays(n.rack, n.svc);
      else if (n.svc === 'air') line = `\u201cI was a cadet in this room, before there was an Air Service to join. Then the survey flights over the river country, which is where you learn navigation or do not come back. The College asked the Service for someone to teach it, and here I am.\u201d`;
      else line = `\u201cI was a cadet in this room. Then twelve years with the regiment, mostly on the frontier. The College asks for you back when it thinks you have something to say. I hope I have.\u201d`;
    }
  } finally { G.ui.endTalk(); } });
}
async function cadetScene(G, n) {
  const r = rng('cadet:' + n.id), home = (G.seed.states || [])[hashStr(n.id) % Math.max(1, (G.seed.states || []).length)]?.n || 'Nieuw Oranje';
  let line = `${n.call} answers in a whisper, eyes still on the board. \u201c${capFirst(callYou(G))}?\u201d`;
  await faceTo(G, n, async (mouth) => { try {
    const seen = new Set();
    for (let g = 0; g < 5; g++) {
      mouth(line);
      const ch = [];
      if (!seen.has('from')) ch.push({ t: 'Where are you from?', k: 'from' });
      if (!seen.has('hard')) ch.push({ t: 'What is hardest here?', k: 'hard' });
      if (!seen.has('after')) ch.push({ t: 'What then, when you pass out?', k: 'after' });
      if (!seen.has('rib') && n.rackSeed != null) ch.push({ t: 'What are your ribbons for?', k: 'rib' });
      ch.push({ t: 'Back to the lecture', k: 'bye' });
      const q = await G.ui.say({ name: n.name, role: n.title, line, choices: ch });
      const k = ch[q]?.k; if (!k || k === 'bye') break; seen.add(k);
      if (k === 'rib') { line = RB.cadetSays(G.career.s.day, n.rackSeed); continue; }
      if (k === 'from') line = `\u201c${home}. ${['A mill town; you will not have heard of it.', 'The capital, but not the part with the Capitol in it.', 'A farm two days from the nearest railway.', 'A river town. My mother keeps the ferry.'][Math.floor(r() * 4)]}\u201d`;
      else if (k === 'hard') line = `\u201c${['The first term. Everything at the run, and nothing ever right the first time.', 'The night navigation. You find out what you did not learn in this room.', 'Being told I was wrong in front of the company. You get used to it.', 'The assault course in winter. The water in the ditch.'][Math.floor(r() * 4)]}\u201d`;
      else line = `\u201c${['The engineers, if they will have me. Bridges.', 'Wherever they send me. That is rather the point.', 'The frontier. My father was there.', 'The signals. Somebody has to make the wireless work.'][Math.floor(r() * 4)]}\u201d`;
    }
  } finally { G.ui.endTalk(); } });
}

// ------------------------------------------------------------------ the assault course, against the clock
const GATE_NAMES = ['the low wall', 'the balance beam', 'the high wall', 'the stepping logs', 'the monkey bars', 'the cargo net', 'the hurdles', 'the tyres'];
const RECORD = 95, PASS = 150, FLOOR = 55;   // the loop is some 330 m: nobody runs it, over and under everything, in less than a minute
const tfmt = (sec) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, '0')}`;
export async function courseScene(G) {
  const c = collegeOf(G), K2 = INFO?.course; if (!K2) return;
  if (RUN) { endRun(G, 'stopped'); return; }
  const r = await G.ui.say({ name: 'The assault course', role: 'The Military College', line: `A loop of beaten earth round the field behind the Hall: the low wall, the beam over the ditch, the high wall by its cleats, the stepping logs, the monkey bars, the cargo net, three hurdles and the tyres, and back to this post. The cadets\u2019 best is ${tfmt(RECORD)}; under ${tfmt(PASS)} is a pass.${c.course.best ? ` Your best: ${tfmt(c.course.best)}.` : ''}`, choices: [{ t: 'Run it', d: 'The clock starts on \u201cgo\u201d' }, { t: 'Not now' }] });
  G.ui.endTalk(); if (r !== 0) return;
  const st = K2.start; G.teleport(st.x, 0.1, st.z, Math.PI / 2);
  const hud = el('div', { id: 'runclock', style: { position: 'fixed', top: '64px', left: '50%', transform: 'translateX(-50%)', zIndex: 15, background: 'rgba(12,10,8,.8)', color: '#f1e7cf', border: '1px solid rgba(232,207,150,.4)', borderRadius: '8px', padding: '6px 14px', font: '600 15px system-ui', letterSpacing: '.04em', textAlign: 'center' } }, 'Ready\u2026');
  document.body.append(hud);
  RUN = { t0: 0, gate: 0, hud, armed: false, startedAt: performance.now() };
  for (const w of ['Three', 'Two', 'One']) { hud.textContent = w; bus.emit('sfx', 'tick'); await sleep(800); if (!RUN) return; }
  hud.textContent = 'Go!'; bus.emit('sfx', 'whistle'); RUN.t0 = performance.now(); RUN.armed = true;
}
function courseTick(G) {
  const R = RUN, K2 = INFO.course; if (!R || !R.armed) return;
  const p = G.player.body.pos, t = (performance.now() - R.t0) / 1000;
  if (R.gate < K2.gates.length) {
    const g = K2.gates[R.gate]; if (Math.hypot(p.x - g.x, p.z - g.z) < 3.4) { R.gate++; bus.emit('sfx', 'tick'); }
    R.hud.textContent = `${tfmt(t)} \u00b7 next: ${GATE_NAMES[R.gate] || 'back to the start'}`;
  } else {
    R.hud.textContent = `${tfmt(t)} \u00b7 back to the start`;
    if (Math.hypot(p.x - K2.start.x, p.z - K2.start.z) < 3.2) { endRun(G, 'done', t); return; }
  }
  const out = p.x < K.course.x0 - 25 || p.x > K.course.x1 + 25 || p.z < K.course.z0 - 25 || p.z > K.course.z1 + 25;
  if (out || t > 600 || G.car?.driving) endRun(G, 'left');
}
function endRun(G, how, t) {
  const R = RUN; if (!R) return; RUN = null; R.hud?.remove();
  if (how !== 'done') { G.ui.toast(how === 'left' ? 'You leave the course; the clock stops.' : 'The clock stopped.', 3500); return; }
  if (t < FLOOR) { G.ui.toast('The sergeant shakes his head: an obstacle missed somewhere. That run does not count.', 5000); return; }
  const C = G.career, c = collegeOf(G), best = !c.course.best || t < c.course.best; c.course.runs++; if (best) c.course.best = Math.round(t * 10) / 10;
  bus.emit('sfx', 'whistle');
  const verdict = t < RECORD ? 'under the cadets\u2019 best: the sergeant will not believe it' : t < PASS ? 'a pass' : 'not yet a pass';
  C.log(`Ran the assault course at the Military College in ${tfmt(t)} (${verdict}).`, 'town');
  G.ui.toast(`The assault course: ${tfmt(t)}, ${verdict}.${best && c.course.runs > 1 ? ' Your best yet.' : ''}`, 6500);
}
// (for the test harness)
export const _state = () => ({ OUT, RM, visit, RUN, ROUTE, GT });
export const _lessons = (G) => lessons(G);
export const _review = (G) => reviewScene(G);
