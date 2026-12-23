// The schools. Every town has its Common School on a street near its middle; Esopus's is on Front Street by Kings
// Bend Square: red brick, two storeys, a bell in a white cupola. Go in by the door and you are in a classroom like any
// in the country: the children at their desks in rows, the teacher at the blackboard on a low dais, the map of the
// states on the wall, the stove, a clock, the coats on their pegs, daylight through three tall windows.
// In school hours (nine till three, Monday to Friday; the dinner hour from twelve the children are out in the yard)
// there is a lesson on, and you can sit in at the back and watch it the way a sitting is watched: the camera on
// whoever is speaking, the lines at the foot. The lessons are the real thing, not a show of one: sums (per cents,
// fractions, interest, averages), letters (what a sentence needs, its and it's, there and their, how to write to your
// member), the natural world (the water's round, thunder and lightning, what a leaf does, levers) and the country
// (how a bill becomes law here, who does what, how a vote is counted, the states, the neighbours, reading a map). The
// teacher puts questions to the class and now and then to you; what you answer right you have learned, and the school
// keeps count. The school has wants you can see: the roof the storm took (a bucket under the drip) and books two to
// a desk. Mend them and you see them mended.
import * as THREE from 'three';
import { Builder } from '../world/kit.js';
import { G as FURN } from '../world/furniture.js';
import { randomLook } from '../actors/rig.js';
import { ONUM_CONTINENTS } from './atlasdata.js';
import { rng, clamp, el, bus, sleep, dateOf, hashStr } from '../util.js';

const CO = { x: -4600, z: -3000 }, W = 11, D = 14, H = 4.3, DAIS = 0.18;
const X0 = CO.x - W / 2, X1 = CO.x + W / 2, Z0 = CO.z - D / 2, Z1 = CO.z + D / 2;
const COLS = [-3.6, -1.2, 1.2, 3.6], ROWS = [-2.5, -0.95, 0.6, 2.15, 3.7];
const ROOM = 'school:in', V3 = (x, y, z) => ({ x, y, z });
const SEAT_Y = 0.37;                       // the pupils' chairs: a child's height
let SC = null, visit = null, L = null;
const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const bare = (n) => String(n || '').replace(/^The /, '');   // "at the Esopus Common School", not "at the The…"
function mat(M, k, o, uv = 1) { if (!M[k]) { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = uv; m.name = k; M[k] = m; } return k; }
const headOf = (n) => { const h = n?.head; return h && h.y > n.pos.y + 0.4 ? V3(h.x, h.y, h.z) : V3(n.pos.x, n.pos.y + 1.1, n.pos.z); };

// ------------------------------------------------------------------ the school's own state
export function schoolOf(G, key, name) {
  const s = G.career.s, A = (s.schools ||= {});
  if (!A[key]) {
    const r = rng('school:' + key), esopus = /esopus/i.test(key);
    A[key] = { name, roll: 120 + Math.floor(r() * 160), rooms: 6 + Math.floor(r() * 4), teachers: 5 + Math.floor(r() * 4),
      roof: esopus ? 0 : r() < 0.3 ? 0 : 1, books: esopus || r() < 0.6 ? 0.5 : 1, sat: 0, right: 0, asked: 0, visits: [], lessons: [] };
  }
  const S = A[key];
  // a mending promised by the county comes due (or does not)
  if (S.roofDue && s.day >= S.roofDue) { S.roof = S.roofOk ? 1 : 0; S.roofDue = 0; }
  return S;
}

// when school keeps: nine to three on weekdays; the dinner hour at twelve
export function hoursNow(G) {
  const m = ((G.clock.minute % 1440) + 1440) % 1440, h = m / 60, dt = dateOf(G.career.s.day), wk = !/Saturday|Sunday/.test(dt.weekday);
  if (!wk) return { open: false, why: `It is ${dt.weekday}. The school keeps Monday to Friday, nine till three.` };
  if (dt.holiday) return { open: false, why: `${dt.holiday.name}: no school today.` };
  if (h < 8.5) return { open: false, why: 'The doors open at half past eight; classes are nine till three.' };
  if (h >= 17) return { open: false, why: 'The school is shut for the night. Classes are nine till three, Monday to Friday.' };
  if (h < 9) return { open: true, class: false, why: 'Before the bell: the children are in the yard and the teacher is chalking up the morning.' };
  if (h >= 12 && h < 13) return { open: true, class: false, why: 'The dinner hour: the children are out in the yard with their pails.' };
  if (h >= 15) return { open: true, class: false, why: 'Lessons are over for the day; the teacher is marking at the desk.' };
  return { open: true, class: true, hour: Math.floor(h) };
}
const SUBJECT_BY_HOUR = { 9: 'letters', 10: 'sums', 11: 'nature', 13: 'country', 14: 'places' };
const SUBJECT_NAME = { letters: 'Reading and writing', sums: 'Sums', nature: 'The natural world', country: 'The country', places: 'Geography' };

// ------------------------------------------------------------------ the lessons
// Each: title, the board as it fills, and the steps. T: the teacher explains (and the board shows line b);
// Q: a question to the class (a child answers, right or wrong, and is put right); Y: the question put to you.
function lessons(G) {
  const st = (G.seed.states || []).slice(), head = G.headTitle || 'head of state', s = G.career.s;
  const seats = G.seed.seats?.total || 181, sen = (G.seed.senate || []).length || st.length * 2, per = Math.max(1, Math.round(sen / Math.max(1, st.length)));
  const nat = G.seed.nation?.name || 'the country';
  const big = st.slice().sort((a, b) => (b.pop || 0) - (a.pop || 0)), bigN = big[0]?.n || 'Nieuw Oranje';
  const byCult = (c) => st.filter((x) => x.cult === c).map((x) => x.n);
  const mts = byCult('mountain'), dut = byCult('dutch'), pra = byCult('prairie');
  const R = Object.fromEntries((ONUM_CONTINENTS || []).map((c) => [c.k, c]));
  const war = s.conflict?.war ? R[s.conflict.k]?.name : null;
  const other = (arr, not) => arr.filter((x) => x !== not);
  return {
    sums: [
      { t: 'Per cents', board: ['Per cent: in every hundred', '10% of 2.40 = 0.24', '2.40 + 0.24 = 2.64', '25% = one quarter'], steps: [
        ['T', 'Per cent means in every hundred. Ten per cent is ten in every hundred, which is the same as one tenth.', 0],
        ['T', 'The loaf was two guilders forty. The baker puts it up ten per cent. One tenth of two forty is twenty-four cents.', 1],
        ['Q', 'So what does the loaf cost now?', ['2.64', '2.50', '3.40', '2.44'], 'Two forty and twenty-four cents more: two sixty-four.', 2],
        ['T', 'Twenty-five per cent is twenty-five in a hundred: one quarter. Fifty per cent is a half.', 3],
        ['Y', 'A coat costs 40 guilders and the shop takes 25 per cent off. What does it cost now?', ['30 guilders', '35 guilders', '15 guilders', '10 guilders'], 'Twenty-five per cent is a quarter; a quarter of 40 is 10; 40 less 10 is 30.'],
        ['T', 'For tomorrow: what is fifteen per cent of sixty? Show your working, not just the answer.'] ] },
      { t: 'Fractions', board: ['1/2 + 1/3 = 3/6 + 2/6 = 5/6', '1/4 + 1/2 = 1/4 + 2/4 = 3/4', 'Two thirds of 12: 12 \u00f7 3 = 4; 4 \u00d7 2 = 8'], steps: [
        ['T', 'To add fractions the bottoms must match. A half and a third: make them sixths. A half is three sixths, a third is two sixths.', 0],
        ['T', 'Three sixths and two sixths are five sixths. The bottom tells you the size of the piece; the top, how many pieces.'],
        ['Q', 'Then what is a quarter and a half?', ['3/4', '2/6', '1/6', '2/4'], 'A half is two quarters; one quarter and two quarters are three quarters.', 1],
        ['T', 'To take two thirds of something, find one third first, then double it.', 2],
        ['Y', 'What is two thirds of 12?', ['8', '6', '9', '4'], 'A third of 12 is 4; two thirds is 8.'],
        ['T', 'For tomorrow: three eighths and one quarter. Make the bottoms match first.'] ] },
      { t: 'Interest', board: ['Simple: sum \u00d7 rate \u00d7 years', '200 \u00d7 0.05 \u00d7 3 = 30', 'Compound: 100, 110, 121, 133.10'], steps: [
        ['T', 'When you lend money, the borrower pays you for the use of it. That payment is interest, and the rate is a per cent a year.', 0],
        ['T', 'Simple interest: the sum, times the rate, times the years. Two hundred guilders at five per cent for three years earns thirty.', 1],
        ['T', 'Compound interest is interest on the interest. A hundred at ten per cent is a hundred and ten after a year, then a hundred and twenty-one.', 2],
        ['Q', 'And after the third year?', ['133.10', '130', '131', '121'], 'Ten per cent of 121 is 12.10; 121 and 12.10 make 133.10.'],
        ['Y', 'You lend 500 guilders at 4 per cent simple interest for 2 years. How much interest is that?', ['40 guilders', '20 guilders', '80 guilders', '45 guilders'], '500 times 0.04 is 20 a year; two years is 40.'],
        ['T', 'That is why a debt left alone grows, and why the Treasury watches the rate. For tomorrow: 300 at 3 per cent for 4 years.'] ] },
      { t: 'The average', board: ['Average = the total \u00f7 how many', '3 + 5 + 7 = 15; 15 \u00f7 3 = 5'], steps: [
        ['T', 'The average of some numbers: add them all up, then divide by how many there are.', 0],
        ['T', 'Rain in three weeks: three inches, five, seven. Fifteen in all, over three weeks: five inches a week, on average.', 1],
        ['Q', 'What is the average of 2, 4 and 9?', ['5', '4', '15', '6'], '2 and 4 and 9 make 15; 15 divided by 3 is 5.'],
        ['Y', 'A League side scores 4, 7, 6 and 3 points in four matches. What is its average?', ['5', '4', '6', '20'], '4, 7, 6 and 3 make 20; 20 over 4 matches is 5.'],
        ['T', 'Mind: the average need not be any of the numbers themselves. For tomorrow: the average of 12, 15, 9 and 20.'] ] },
    ],
    letters: [
      { t: 'What a sentence needs', board: ['A sentence: a subject and a verb', 'The river rose.', 'subject: the river \u00b7 verb: rose'], steps: [
        ['T', 'A sentence needs two things. A subject: who or what it is about. And a verb: what they do, or are.', 0],
        ['T', 'The river rose. What is it about? The river. What did it do? It rose. That is a whole sentence.', 2],
        ['Q', 'In "The baker sells bread", which word is the verb?', ['sells', 'baker', 'bread', 'the'], 'Selling is what the baker does: sells is the verb.'],
        ['Y', 'Which of these is a whole sentence?', ['The ferry left at noon.', 'Left at noon.', 'The ferry at noon.', 'Because the ferry left.'], 'It has a subject, the ferry, and a verb, left, and it stands on its own.'],
        ['T', 'For tomorrow: five sentences about your street. Underline the subject once and the verb twice.'] ] },
      { t: 'Its and it\u2019s', board: ['it\u2019s = it is, or it has', 'its = belonging to it', '(like his and hers: no apostrophe)'], steps: [
        ['T', 'The apostrophe in it\u2019s marks letters left out. It\u2019s is short for it is, or it has.', 0],
        ['T', 'Its, without the apostrophe, means belonging to it. Like his and hers, which have none either.', 1],
        ['Q', 'The dog wagged blank tail. Which goes in the blank?', ['its', 'it\u2019s', 'its\u2019', 'it is'], 'The tail belongs to the dog: its, with no apostrophe.'],
        ['Y', '"___ raining again." Which is right?', ['It\u2019s', 'Its', 'Its\u2019', 'It'], 'It is raining again: it\u2019s, with the apostrophe for the missing i.'],
        ['T', 'A trick: say it is in its place. If it still makes sense, write it\u2019s. For tomorrow: ten sentences, five of each.'] ] },
      { t: 'There, their and they\u2019re', board: ['there: a place', 'their: belonging to them', 'they\u2019re: they are'], steps: [
        ['T', 'Three words that sound the same. There is a place: over there. It has here inside it, and here is a place too.', 0],
        ['T', 'Their means belonging to them. They\u2019re is they are, with the a left out.', 2],
        ['Q', 'The children left blank coats on the pegs.', ['their', 'there', 'they\u2019re', 'thier'], 'The coats belong to the children: their.'],
        ['Y', '"___ going to the match tonight." Which is right?', ['They\u2019re', 'Their', 'There', 'Thier'], 'They are going: they\u2019re.'],
        ['T', 'For tomorrow: a short letter to a cousin, with each of the three used once, and used right.'] ] },
      { t: 'A letter to your member', board: ['1. Who you are, and where you live', '2. What you ask for', '3. Why: the facts, briefly', '4. Thank them, and sign it'], steps: [
        ['T', 'Anyone in this room may write to the member for this district, and the member\u2019s office must read it. Here is how to be heard.', 0],
        ['T', 'First say who you are and where you live, so they know you are theirs to answer. Then what you ask for, plainly.', 1],
        ['T', 'Then why, with the facts: the road, the date it flooded, how many houses. Short. Then thank them and sign your name.', 3],
        ['Q', 'Should the letter be long, so they see how much you care?', ['No: short and plain', 'Yes: the longer the better', 'Only if it rhymes', 'It does not matter'], 'A busy office reads the short ones first. Short and plain is heard.'],
        ['Y', 'What comes first in a letter to your member?', ['Who you are and where you live', 'A long story', 'The weather', 'Your signature'], 'They answer their own district first: say you are in it.'],
        ['T', 'For tomorrow: write to the member about something on your street that wants mending. The best three will be posted.'] ] },
    ],
    nature: [
      { t: 'The water\u2019s round', board: ['evaporation: water to vapour', 'condensation: vapour to cloud', 'precipitation: rain, snow, hail', 'collection: rivers, lakes, the sea'], steps: [
        ['T', 'The sun warms the river and the sea, and some of the water rises into the air as vapour you cannot see. That is evaporation.', 0],
        ['T', 'High up it is cold. The vapour cools into tiny drops, and the drops together are a cloud. That is condensation.', 1],
        ['Q', 'When the cloud gives its water back as rain, what do we call it?', ['precipitation', 'evaporation', 'condensation', 'erosion'], 'Rain, snow and hail are all precipitation.', 2],
        ['T', 'And the rain runs into the streams and the river and back to the sea, and the round begins again.', 3],
        ['Y', 'What do we call water turning to vapour in the sun?', ['evaporation', 'condensation', 'precipitation', 'freezing'], 'Evaporation: the sun\u2019s heat lifts the water into the air.'],
        ['T', 'The river that came over the wharf this year came down from the hills as rain. For tomorrow: draw the round, with the four words on it.'] ] },
      { t: 'Thunder and lightning', board: ['light: almost at once', 'sound: about 343 metres a second', 'about 3 seconds = 1 kilometre'], steps: [
        ['T', 'Lightning and thunder happen at the same moment. The light reaches us almost at once. The sound is slower.', 0],
        ['T', 'Sound goes about three hundred and forty metres a second in air. So it takes about three seconds to come a kilometre.', 2],
        ['Q', 'You see the flash and count six seconds before the thunder. How far off is the storm?', ['about 2 kilometres', 'about 6 kilometres', 'about 18 kilometres', 'right overhead'], 'Six seconds, three to a kilometre: about two kilometres.'],
        ['Y', 'Nine seconds between the flash and the thunder. How far off is the storm?', ['about 3 kilometres', 'about 9 kilometres', 'about 1 kilometre', 'about 30 kilometres'], 'Nine seconds, three to a kilometre: three kilometres.'],
        ['T', 'If the count gets shorter, the storm is coming nearer: go indoors, and keep away from tall trees and open water.'] ] },
      { t: 'What a leaf does', board: ['light + water + air \u2192 sugar + oxygen', 'photosynthesis', 'roots drink; leaves breathe through pores'], steps: [
        ['T', 'A plant makes its own food. In the light, a leaf takes water from the roots and a gas from the air, carbon dioxide, and makes sugar.', 0],
        ['T', 'We call that photosynthesis: putting together with light. It is why plants need the sun, and why they are green.', 1],
        ['Q', 'And what gas does a leaf give back to the air while it does it?', ['oxygen', 'smoke', 'steam', 'carbon dioxide'], 'Oxygen: the air we breathe.'],
        ['Y', 'What does a plant need to make its food?', ['Light, water and air', 'Soil alone', 'Darkness and water', 'Only water'], 'Light, water from the roots, and carbon dioxide from the air.'],
        ['T', 'For tomorrow: put a cup over a patch of grass for a week and see what the dark does to it.'] ] },
      { t: 'Levers', board: ['push \u00d7 its distance = load \u00d7 its distance', '30 kg \u00d7 2 m = 60 kg \u00d7 1 m', 'longer bar: less push'], steps: [
        ['T', 'A lever is a bar on a pivot. A see-saw, a crowbar, a pair of scissors.', 0],
        ['T', 'The rule: the push times its distance from the pivot equals the load times its distance. Sit further out and you lift more.', 0],
        ['Q', 'A child of 30 kilograms sits 2 metres from the middle of a see-saw. Where must a man of 60 kilograms sit to balance?', ['1 metre from the middle', '2 metres', '4 metres', 'on the end'], '30 times 2 is 60; 60 times 1 is 60. One metre.', 1],
        ['Y', 'To lift the same stone with less push, you want:', ['a longer bar', 'a shorter bar', 'a thicker bar', 'it makes no difference'], 'The further your push is from the pivot, the less of it you need.', 2],
        ['T', 'The men on the wharf with the long poles know this without the sum. For tomorrow: find three levers at home.'] ] },
    ],
    country: [
      { t: 'How a law is made', board: ['1. A member puts in a bill', '2. Committee: hears it, may amend it', '3. Debate, then the House votes', '4. The Senate does the same', `5. The ${head} signs it, or vetoes it`], steps: [
        ['T', 'A law starts as a bill. A member of the House writes it and puts it in.', 0],
        ['T', 'It goes to a committee, which hears witnesses for some days and may change it. If the committee reports it, it is debated on the floor.', 1],
        ['T', `Then the House calls the roll. If it carries, it goes to the Senate, which takes its own time and votes. Then to the ${head}.`, 3],
        ['Q', 'After the House passes a bill, where does it go?', ['the Senate', 'the High Court', 'back to committee', 'the newspapers'], 'To the Senate, which must pass it too.'],
        ['Y', 'Who signs a bill into law?', [`the ${head}`, 'the High Court', 'the committee', 'the Treasury'], `The ${head} signs it, or sends it back with a veto.`, 4],
        ['T', 'It takes weeks, on purpose: so a law is looked at by many people before it binds everyone. For tomorrow: follow one bill in the paper.'] ] },
      { t: 'Who does what', board: ['The House and the Senate: make the laws', `The ${head} and the ministers: carry them out`, 'The High Court: says what the laws mean'], steps: [
        ['T', 'The work of governing is split three ways, so that no one holds all of it.', 0],
        ['T', `The House and the Senate make the laws. The ${head} and the ministers carry them out.`, 1],
        ['T', 'The High Court says what the laws and the Charter mean, and may strike down a law that breaks the Charter.', 2],
        ['Q', 'Which can strike down a law that breaks the Charter?', ['the High Court', 'the Senate', 'the ministers', 'the county'], 'The High Court: it reads the laws against the Charter.'],
        ['Y', 'Who makes the laws?', ['the House and the Senate', `the ${head} alone`, 'the High Court', 'the papers'], 'Both chambers must pass a bill before it can become law.'],
        ['T', 'For tomorrow: one thing each of the three did this week. The papers will tell you.'] ] },
      { t: 'Counting a vote', board: [`The House: ${seats} seats`, 'To pass: more than half of those voting', '160 voting: 81 to pass', `The Senate: ${per} from every state`], steps: [
        ['T', `The House has ${seats} seats. A bill passes with more than half of the members who vote on it.`, 1],
        ['Q', 'If 160 members vote, how many must vote aye for the bill to pass?', ['81', '80', '160', '91'], 'Half of 160 is 80; more than half is 81.', 2],
        ['T', `In the Senate every state has the same voice, big or small: ${per} senators each.`, 3],
        ['Y', `${bigN} has the most people of any state. How many senators does it send?`, [String(per), String(per * 2), '10', '1'], `The same as every other state: ${per}.`],
        ['T', 'So the House counts the people, and the Senate counts the states. For tomorrow: why do you think it was built that way?'] ] },
    ],
    places: [
      { t: 'The states', board: [`${st.length} states`, `The most people: ${bigN}`, `The Dutch coast: ${dut.slice(0, 4).join(', ')}`, `The mountains: ${mts.join(', ') || 'Kestrel, Pinevale'}`], steps: [
        ['T', `There are ${st.length} states in ${nat}, and each has its own capital, legislature and governor.`, 0],
        ['T', `The old Dutch states lie along the coast: ${dut.slice(0, 4).join(', ')}. West of them the midlands, then the prairie, the high plains and the mountains.`, 2],
        ['Q', 'Which state has the most people?', [bigN, ...other(big.slice(1, 4).map((x) => x.n), bigN)].slice(0, 4), `${bigN}: the docks, the banks, and the most people of any state.`, 1],
        ['Y', 'Which of these is a mountain state?', [mts[0] || 'Kestrel', ...[dut[1], pra[0], dut[2]].filter(Boolean)].slice(0, 4), `${mts.join(' and ') || 'Kestrel and Pinevale'} lie in the mountains of the west.`, 3],
        ['T', 'For tomorrow: the capital of every state on the map, from memory. Start with the coast.'] ] },
      { t: 'Our neighbours', board: ['North: the Pale, iron', 'East: the Reach, grain', 'South: the Horn League, ports; the Salt Isles', 'West: the Free Marches; inland, the Rift'], steps: [
        ['T', 'Beyond our borders are other countries, each with its own ways. To the north, the Pale: an iron plateau. Its capital is ' + (R.pale?.cap || 'Winterkirk') + '.', 0],
        ['T', 'To the east the Reach, its grain plains.' + (war === R.reach?.name ? ' We are at war with the Reach, as you all know.' : '') + ' To the south the Horn League\u2019s ports on the strait, and the Salt Isles.', 2],
        ['Q', 'Which neighbour grows grain on the eastern plains?', ['the Reach', 'the Pale', 'the Salt Isles', 'the Free Marches'], 'The Reach: the eastern grain plains.', 1],
        ['Y', 'Where are the Salt Isles?', ['in the southern sea', 'on the northern plateau', 'in the western cantons', 'up the inland river'], 'An archipelago in the south: islands, and the salt trade.', 3],
        ['T', 'For tomorrow: one thing we buy from each of them, and one thing we sell.'] ] },
      { t: 'Reading a map', board: ['North is at the top', '1 : 50 000 \u2192 1 cm = 500 m', '4 cm = 2 kilometres'], steps: [
        ['T', 'On a map, north is at the top unless the map says otherwise. Face north: east is on your right, west on your left.', 0],
        ['Q', 'Face north and turn to your right. Which way do you face now?', ['east', 'west', 'south', 'north'], 'A quarter turn right from north is east.'],
        ['T', 'The scale says how far the ground is. One to fifty thousand means one centimetre on the map is fifty thousand on the ground: five hundred metres.', 1],
        ['Y', 'On a map at one to fifty thousand, two places are 4 centimetres apart. How far is that on the ground?', ['2 kilometres', '4 kilometres', '200 metres', '20 kilometres'], 'Each centimetre is half a kilometre; four of them is two kilometres.', 2],
        ['T', 'With a map, a scale and a compass you will not be lost. For tomorrow: draw your street to a scale, with north marked.'] ] },
    ],
  };
}

// ------------------------------------------------------------------ the classroom, built once off the map
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, cx: c.getContext('2d'), tex: t }; }
function deskGeo() {   // a child's desk: a sloping lid on a shelf, on two iron ends
  const top = new THREE.BoxGeometry(0.66, 0.035, 0.46); top.rotateX(-0.1); top.translate(0, 0.66, 0);
  const lip = new THREE.BoxGeometry(0.66, 0.03, 0.1); lip.translate(0, 0.69, -0.26);
  const shelf = new THREE.BoxGeometry(0.6, 0.02, 0.36); shelf.translate(0, 0.52, -0.02);
  const back = new THREE.BoxGeometry(0.6, 0.14, 0.02); back.translate(0, 0.59, -0.2);
  return mergeAll([top, lip, shelf, back]);
}
function deskIronGeo() {
  const parts = [];
  for (const x of [-0.31, 0.31]) {
    const a = new THREE.BoxGeometry(0.03, 0.64, 0.05); a.translate(x, 0.32, -0.18); parts.push(a);
    const b = new THREE.BoxGeometry(0.03, 0.64, 0.05); b.translate(x, 0.32, 0.18); parts.push(b);
    const f = new THREE.BoxGeometry(0.04, 0.04, 0.5); f.translate(x, 0.03, 0); parts.push(f);
    const c = new THREE.BoxGeometry(0.03, 0.04, 0.4); c.rotateX(0.75); c.translate(x, 0.3, 0); parts.push(c);
  }
  return mergeAll(parts);
}
function mergeAll(gs) {   // a plain merge for a few boxes: position, normal, uv
  let n = 0; for (const g of gs) n += (g.index ? g.index.count : g.attributes.position.count);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  for (let g of gs) { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position.array, q = g.attributes.normal.array, u = g.attributes.uv.array; P.set(p, o * 3); N.set(q, o * 3); U.set(u, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return out;
}
function paintMap(G, cx, w, h) {
  const st = G.seed.states || [], nat = G.seed.nation?.name || 'The Country';
  cx.fillStyle = '#e9dcb8'; cx.fillRect(0, 0, w, h);
  const g = cx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7); g.addColorStop(0, 'rgba(255,248,225,0)'); g.addColorStop(1, 'rgba(120,90,50,.28)'); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  cx.fillStyle = '#3a2c1c'; cx.textAlign = 'center'; cx.font = '700 30px Georgia, serif'; cx.fillText(('The States of ' + nat.replace(/^The /, '')).toUpperCase(), w / 2, 44);
  // the land: one soft shape; the sea to the east and south
  cx.fillStyle = '#9fb7c2'; cx.fillRect(w * 0.9, 60, w * 0.1, h - 60); cx.fillRect(0, h * 0.88, w, h * 0.12);
  const REG = { pacific: [0.07, 0.5], mountain: [0.2, 0.45], highplains: [0.34, 0.42], prairie: [0.49, 0.45], midlands: [0.63, 0.46], delta: [0.56, 0.78], yankee: [0.8, 0.24], dutch: [0.82, 0.6] };
  const COL = { pacific: '#c9d6a3', mountain: '#d4c4a2', highplains: '#e2d29b', prairie: '#e8dd9e', midlands: '#cddba6', delta: '#b9d2a8', yankee: '#d9c7b5', dutch: '#e6c2a6' };
  const seen = {};
  for (const sx of st) {
    const k = sx.cult in REG ? sx.cult : 'midlands', i = (seen[k] = (seen[k] || 0) + 1) - 1, [fx, fy] = REG[k];
    const x = fx * w + ((i % 2) ? 34 : -34) * (i > 1 ? 1.4 : 1), y = fy * h + (i - 1) * 46;
    cx.fillStyle = COL[k]; cx.strokeStyle = 'rgba(80,60,40,.55)'; cx.lineWidth = 1.5;
    cx.beginPath(); cx.roundRect ? cx.roundRect(x - 62, y - 18, 124, 36, 8) : cx.rect(x - 62, y - 18, 124, 36); cx.fill(); cx.stroke();
    cx.fillStyle = '#2e2216'; cx.font = '600 15px Georgia, serif'; cx.fillText(sx.n, x, y + 5);
  }
  // a river, the compass and the scale
  cx.strokeStyle = '#6f93a6'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(w * 0.52, 70); cx.bezierCurveTo(w * 0.6, h * 0.35, w * 0.48, h * 0.6, w * 0.6, h * 0.88); cx.stroke();
  cx.fillStyle = '#3a2c1c'; cx.font = '700 20px Georgia, serif'; cx.fillText('N', w - 52, 84); cx.beginPath(); cx.moveTo(w - 52, 92); cx.lineTo(w - 60, 120); cx.lineTo(w - 44, 120); cx.closePath(); cx.fill();
  cx.fillRect(40, h - 30, 120, 4); cx.font = '13px Georgia, serif'; cx.textAlign = 'left'; cx.fillText('0          200 miles', 40, h - 38);
}
function paintClock(cx, w) { cx.fillStyle = '#f6f1e4'; cx.beginPath(); cx.arc(w / 2, w / 2, w / 2 - 4, 0, 7); cx.fill(); cx.strokeStyle = '#2a2018'; cx.lineWidth = 8; cx.stroke();
  cx.fillStyle = '#2a2018'; cx.font = '700 30px Georgia, serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  ['XII', 'III', 'VI', 'IX'].forEach((t, i) => { const a = i * Math.PI / 2; cx.fillText(t, w / 2 + Math.sin(a) * (w / 2 - 34), w / 2 - Math.cos(a) * (w / 2 - 34)); });
  for (let i = 0; i < 12; i++) { if (i % 3 === 0) continue; const a = i * Math.PI / 6; cx.fillRect(w / 2 + Math.sin(a) * (w / 2 - 26) - 3, w / 2 - Math.cos(a) * (w / 2 - 26) - 3, 6, 6); } }

function build(G) {
  if (SC) return SC;
  const M = G.M, B = new Builder(G.phys, M), P = G.phys;
  const wall = mat(M, 'sc:wall', { color: 0xe3d9c2, roughness: 0.92 }), dado = mat(M, 'sc:dado', { color: 0x5d4128, roughness: 0.6 }), board = mat(M, 'sc:slate', { color: 0x1f2b25, roughness: 0.95 });
  const deskW = mat(M, 'sc:desk', { color: 0x7a5534, roughness: 0.55 }), iron = 'iron', day = mat(M, 'sc:day', { color: 0xdfe8ee, emissive: 0xe8f0f4, emissiveIntensity: 1.05, roughness: 0.2 });
  // the shell: boards underfoot, a plaster ceiling, walls panelled to the dado
  B.box(X0 - 0.3, -0.3, Z0 - 0.3, X1 + 0.3, 0, Z1 + 0.3, 'woodFloor', { tag: 'floor', cast: false });
  B.box(X0 - 0.3, H, Z0 - 0.3, X1 + 0.3, H + 0.3, Z1 + 0.3, 'ceiling', { cast: false });
  B.box(X0 - 0.3, 0, Z0 - 0.3, X1 + 0.3, H, Z0, wall, { tag: 'wall' });
  B.box(X0 - 0.3, 0, Z0, X0, H, Z1, wall, { tag: 'wall' });
  const WZ = [CO.z - 3.8, CO.z - 0.2, CO.z + 3.4], ww = 1.7, wy0 = 1.0, wy1 = 3.4;
  B.box(X1, 0, Z0, X1 + 0.3, wy0, Z1, wall, { tag: 'wall' }); B.box(X1, wy1, Z0, X1 + 0.3, H, Z1, wall, { tag: 'wall' });
  { let z = Z0; for (const wz of WZ) { B.box(X1, wy0, z, X1 + 0.3, wy1, wz - ww / 2, wall, { tag: 'wall' }); z = wz + ww / 2; } B.box(X1, wy0, z, X1 + 0.3, wy1, Z1, wall, { tag: 'wall' }); }
  for (const wz of WZ) {   // the glass, white sashes and a sill
    B.box(X1 + 0.14, wy0, wz - ww / 2, X1 + 0.18, wy1, wz + ww / 2, day, { collide: true, cast: false });
    B.box(X1 + 0.08, wy0 - 0.08, wz - ww / 2 - 0.06, X1 + 0.3, wy0, wz + ww / 2 + 0.06, 'white', { collide: false });
    B.box(X1 - 0.12, wy0 - 0.06, wz - ww / 2 - 0.04, X1 + 0.02, wy0 - 0.02, wz + ww / 2 + 0.04, 'white', { collide: false });
    B.box(X1 + 0.1, wy0, wz - 0.025, X1 + 0.14, wy1, wz + 0.025, 'white', { collide: false, cast: false });
    for (const y of [(wy0 + wy1) / 2, wy0 + (wy1 - wy0) * 0.25, wy0 + (wy1 - wy0) * 0.75]) B.box(X1 + 0.1, y - 0.02, wz - ww / 2, X1 + 0.14, y + 0.02, wz + ww / 2, 'white', { collide: false, cast: false });
  }
  // the back wall and its door
  B.box(X0 - 0.3, 0, Z1, CO.x - 0.8, H, Z1 + 0.3, wall, { tag: 'wall' }); B.box(CO.x + 0.8, 0, Z1, X1 + 0.3, H, Z1 + 0.3, wall, { tag: 'wall' }); B.box(CO.x - 0.8, 2.45, Z1, CO.x + 0.8, H, Z1 + 0.3, wall, { tag: 'wall' });
  B.box(CO.x - 0.8, 0, Z1 + 0.04, CO.x + 0.8, 2.45, Z1 + 0.12, 'woodDark', { tag: 'wall' }); B.box(CO.x - 0.5, 1.35, Z1 + 0.02, CO.x + 0.5, 2.2, Z1 + 0.04, day, { collide: false, cast: false });
  B.box(CO.x - 0.95, 0, Z1 - 0.06, CO.x - 0.8, 2.6, Z1, 'white', { collide: false }); B.box(CO.x + 0.8, 0, Z1 - 0.06, CO.x + 0.95, 2.6, Z1, 'white', { collide: false }); B.box(CO.x - 0.95, 2.45, Z1 - 0.06, CO.x + 0.95, 2.6, Z1, 'white', { collide: false });
  B.box(CO.x + 0.55, 1.0, Z1 - 0.05, CO.x + 0.62, 1.07, Z1, 'brass', { collide: false, cast: false });
  // the dado: dark boarding to waist height all round, a rail on it; a white cornice
  for (const [a, b, c, d, h] of [[X0, Z0, X1, Z0 + 0.04, 1.2], [X0, Z0, X0 + 0.04, Z1, 1.2], [X0, Z1 - 0.04, X1, Z1, 1.2], [X1 - 0.04, Z0, X1, Z1, wy0 - 0.08]]) {
    B.box(a, 0, b, c, h, d, dado, { collide: false, cast: false }); B.box(a - 0.01, h, b - 0.01, c + 0.01, h + 0.05, d + 0.01, 'woodDark', { collide: false, cast: false });
    B.box(a, H - 0.18, b, c, H, d, 'white', { collide: false, cast: false });
  }
  // the dais the teacher stands on, the length of the front
  B.box(X0, 0, Z0, X1, DAIS, Z0 + 2.9, 'wood', { tag: 'floor', cast: false }); B.box(X0, DAIS - 0.03, Z0 + 2.88, X1, DAIS, Z0 + 2.92, 'woodDark', { collide: false, cast: false });
  // the blackboard, its frame and ledge (the chalk and the duster on it)
  const bx0 = CO.x - 3.0, bx1 = CO.x + 1.4, by0 = DAIS + 0.95, by1 = DAIS + 2.25;
  B.box(bx0 - 0.08, by0 - 0.08, Z0, bx1 + 0.08, by1 + 0.08, Z0 + 0.05, 'woodDark', { collide: false });
  B.box(bx0, by0 - 0.12, Z0, bx1, by0 - 0.08, Z0 + 0.13, 'woodDark', { collide: false });
  for (const x of [bx0 + 0.4, bx0 + 0.55, bx1 - 0.9]) B.box(x, by0 - 0.08, Z0 + 0.05, x + 0.08, by0 - 0.065, Z0 + 0.065, 'white', { collide: false, cast: false });
  B.box(bx1 - 0.6, by0 - 0.08, Z0 + 0.03, bx1 - 0.42, by0 - 0.03, Z0 + 0.1, 'woodDark', { collide: false });
  const BD = canvasTex(1024, 302); const bmesh = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0, by1 - by0), new THREE.MeshStandardMaterial({ map: BD.tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: BD.tex, emissiveIntensity: 0.06 }));
  bmesh.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, Z0 + 0.056); B.extra.push(bmesh);
  // the map of the states, on its roller
  const MP = canvasTex(768, 512); paintMap(G, MP.cx, 768, 512);
  const mx0 = CO.x + 2.05, mx1 = CO.x + 4.75, my0 = 1.35, my1 = 3.15;
  const mmesh = new THREE.Mesh(new THREE.PlaneGeometry(mx1 - mx0, my1 - my0), new THREE.MeshStandardMaterial({ map: MP.tex, roughness: 0.85 })); mmesh.position.set((mx0 + mx1) / 2, (my0 + my1) / 2, Z0 + 0.04); B.extra.push(mmesh);
  { const g = new THREE.CylinderGeometry(0.035, 0.035, mx1 - mx0 + 0.16, 10); g.rotateZ(Math.PI / 2); g.translate((mx0 + mx1) / 2, my1 + 0.04, Z0 + 0.06); B.addGeo(g, 'woodDark', false); const g2 = g.clone(); g2.translate(0, my0 - my1 - 0.08, 0); B.addGeo(g2, 'woodDark', false); }
  // the clock over the board
  const CK = canvasTex(256, 256); paintClock(CK.cx, 256);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.27, 40), new THREE.MeshStandardMaterial({ map: CK.tex, roughness: 0.5 })); face.position.set((bx0 + bx1) / 2, 3.55, Z0 + 0.05); B.extra.push(face);
  { const rim = new THREE.TorusGeometry(0.275, 0.025, 8, 40); rim.translate((bx0 + bx1) / 2, 3.55, Z0 + 0.05); B.addGeo(rim, 'woodDark', false); }
  const hand = (len, wd) => { const g = new THREE.BoxGeometry(wd, len, 0.01); g.translate(0, len / 2 - 0.03, 0); const m = new THREE.Mesh(g, M.iron || new THREE.MeshStandardMaterial({ color: 0x222222 })); m.position.set((bx0 + bx1) / 2, 3.55, Z0 + 0.065); B.extra.push(m); return m; };
  const hH = hand(0.15, 0.022), hM = hand(0.22, 0.014);
  // the teacher's desk and chair, on the dais
  B.instance('desk', FURN.desk, 'walnut', CO.x + 2.7, DAIS, Z0 + 1.75, 0); P.addBox(CO.x + 2.12, DAIS, Z0 + 1.42, CO.x + 3.28, DAIS + 0.8, Z0 + 2.08, 'desk');
  B.instance('chair', FURN.chair, 'woodDark', CO.x + 2.7, DAIS, Z0 + 1.1, 0);
  for (const [dx, dz, w2, h2] of [[-0.3, 0.05, 0.22, 0.05], [0.15, -0.05, 0.3, 0.02], [0.32, 0.12, 0.08, 0.1]]) B.box(CO.x + 2.7 + dx - w2 / 2, DAIS + 0.79, Z0 + 1.75 + dz - 0.12, CO.x + 2.7 + dx + w2 / 2, DAIS + 0.79 + h2, Z0 + 1.75 + dz + 0.12, dx > 0.3 ? 'brass' : 'paper', { collide: false, cast: false });
  // the children's desks: four across, five back, each with its chair; the visitor's chair at the back wall
  const seats = [];
  for (const rz of ROWS) for (const cx of COLS) {
    const x = CO.x + cx, z = CO.z + rz;
    B.instance('sc:desk', deskGeo, deskW, x, 0, z, Math.PI); B.instance('sc:deskIron', deskIronGeo, iron, x, 0, z, Math.PI);
    B.instance('sc:chair', FURN.chair, 'woodDark', x, 0, z + 0.55, Math.PI, 0.8, 0.8, 0.8);
    P.addBox(x - 0.34, 0, z - 0.26, x + 0.34, 0.7, z + 0.26, 'desk');
    seats.push({ x, y: SEAT_Y, foot: 0, z: z + 0.55, yaw: Math.PI, kind: 'chair', taken: null, desk: { x, z } });   // (hands in the lap: a grown-up's writing pose does not fit a child's desk)
  }
  B.instance('chair', FURN.chair, 'woodDark', CO.x + 4.4, 0, Z1 - 0.9, Math.PI);
  // the bookcase, the stove and its pipe, the coats on their pegs, the globe
  B.instance('shelf', FURN.shelf, 'woodDark', X0 + 0.24, 0, CO.z + 1.2, Math.PI / 2); B.instance('books', FURN.books, 'fabricRed', X0 + 0.24, 0, CO.z + 1.2, Math.PI / 2); P.addBox(X0, 0, CO.z + 0.3, X0 + 0.45, 2.4, CO.z + 2.1, 'shelf');
  { const sx = X0 + 0.75, sz = CO.z - 2.2; const g = new THREE.CylinderGeometry(0.34, 0.38, 0.95, 18); g.translate(sx, 0.55, sz); B.addGeo(g, 'iron', true); const t = new THREE.CylinderGeometry(0.4, 0.4, 0.06, 18); t.translate(sx, 1.05, sz); B.addGeo(t, 'iron', true);
    const p1 = new THREE.CylinderGeometry(0.07, 0.07, H - 1.05, 10); p1.translate(sx, 1.05 + (H - 1.05) / 2, sz); B.addGeo(p1, 'iron', false); B.box(sx - 0.6, 0, sz - 0.6, sx + 0.6, 0.02, sz + 0.6, 'ashlar', { collide: false, cast: false }); P.addCyl(sx, sz, 0.42, 0, 1.1, 'stove'); }
  const coatM = [mat(M, 'sc:coat1', { color: 0x3b3f52, roughness: 0.9 }), mat(M, 'sc:coat2', { color: 0x5a3e2e, roughness: 0.9 }), mat(M, 'sc:coat3', { color: 0x4c5a44, roughness: 0.9 }), mat(M, 'sc:coat4', { color: 0x7a2e2e, roughness: 0.9 })];
  B.box(X0 + 0.4, 1.55, Z1 - 0.06, CO.x - 1.2, 1.62, Z1 - 0.02, 'woodDark', { collide: false, cast: false });
  B.box(CO.x + 1.2, 1.55, Z1 - 0.06, X1 - 0.6, 1.62, Z1 - 0.02, 'woodDark', { collide: false, cast: false });
  { const r = rng('coats'); let k = 0; for (let x = X0 + 0.6; x < X1 - 0.8; x += 0.42) { if (Math.abs(x - CO.x) < 1.3) continue; if (r() < 0.3) continue; const h = 0.55 + r() * 0.2; B.box(x - 0.14, 1.55 - h, Z1 - 0.16, x + 0.14, 1.56, Z1 - 0.05, coatM[k++ % 4], { collide: false, cast: true }); } }
  { const gx = CO.x + 4.6, gz = Z0 + 3.4; B.box(gx - 0.25, 0, gz - 0.25, gx + 0.25, 0.78, gz + 0.25, 'woodDark'); const s = new THREE.SphereGeometry(0.2, 20, 14); s.translate(gx, 1.0, gz); B.addGeo(s, mat(M, 'sc:globe', { color: 0x7fa0a8, roughness: 0.5 }), true);
    const ring = new THREE.TorusGeometry(0.23, 0.01, 6, 30); ring.rotateY(Math.PI / 2); ring.translate(gx, 1.0, gz); B.addGeo(ring, 'brass', false); P.addBox(gx - 0.3, 0, gz - 0.3, gx + 0.3, 1.2, gz + 0.3, 'globe'); }
  // the bucket under the drip (shown while the roof leaks), and books on the desks (on every other desk while they share)
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.3, 16, 1, true).translate(0, 0.15, 0), M.iron); bucket.position.set(CO.x - 2.4, 0, CO.z + 1.4); B.extra.push(bucket);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16).rotateX(-Math.PI / 2), M.water || M.glass); water.position.set(CO.x - 2.4, 0.2, CO.z + 1.4); B.extra.push(water);
  const drip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), M.water || M.glass); drip.position.set(CO.x - 2.4, H - 0.1, CO.z + 1.4); B.extra.push(drip);
  const stain = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20).rotateX(Math.PI / 2), mat(M, 'sc:stain', { color: 0xb49a6a, roughness: 1, transparent: true, opacity: 0.55 })); stain.position.set(CO.x - 2.4, H - 0.005, CO.z + 1.4); B.extra.push(stain);
  const bookGeo = new THREE.BoxGeometry(0.2, 0.03, 0.15), bookMat = M[mat(M, 'sc:book', { color: 0x6b2a22, roughness: 0.7 })];
  const books = new THREE.InstancedMesh(bookGeo, bookMat, seats.length); books.castShadow = true; { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); seats.forEach((st, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i % 3 - 1) * 0.2); m4.compose(new THREE.Vector3(st.desk.x + (i % 2 ? 0.1 : -0.12), 0.7, st.desk.z + 0.03), q, new THREE.Vector3(1, 1, 1)); books.setMatrixAt(i, m4); }); } B.extra.push(books);
  // pendant lamps, and the daylight from the windows
  for (const [x, z] of [[-2.4, -3], [2.4, -3], [-2.4, 1.8], [2.4, 1.8]]) { const g = new THREE.SphereGeometry(0.16, 14, 10); g.translate(CO.x + x, H - 0.75, CO.z + z); B.addGeo(g, 'lampGlow', false); const c = new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4); c.translate(CO.x + x, H - 0.37, CO.z + z); B.addGeo(c, 'iron', false); B.light(CO.x + x, H - 0.9, CO.z + z, 0xffe2b8, 10, 9, ROOM); }
  for (const wz of WZ) B.light(X1 - 0.6, 2.2, wz, 0xe6eef6, 12, 8, ROOM);
  B.room(ROOM, 'The Common School', 'A classroom', X0, Z0, X1, Z1 + 0.3, -1, H + 0.5, { indoor: true, reverb: 0.3, surface: 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  const auto = (B.autoSeats || []), visitorSeat = auto.find((q) => Math.abs(q.x - (CO.x + 4.4)) < 0.2 && q.z > Z1 - 1.5) || { x: CO.x + 4.4, y: 0.46, z: Z1 - 0.9, yaw: Math.PI, kind: 'chair' };
  const deskSeat = auto.find((q) => Math.abs(q.x - (CO.x + 2.7)) < 0.2 && q.z < Z0 + 1.5) || { x: CO.x + 2.7, y: DAIS + 0.46, z: Z0 + 1.1, yaw: 0, kind: 'chair' };
  deskSeat.kind = 'desk';
  G.director?.spots.push(
    { kind: 'schoolx', x: CO.x, y: 1.1, z: Z1 - 0.7, r: 1.3, room: ROOM, label: 'Out to the street' },
    { kind: 'schoollesson', x: CO.x + 4.4, y: 1.1, z: Z1 - 1.6, r: 1.3, room: ROOM, label: 'Sit in on the lesson' },
    { kind: 'schoolhead', x: CO.x + 0.9, y: 1.1, z: Z0 + 3.3, r: 1.5, room: ROOM, label: 'The school: a word with the teacher' },
    { kind: 'schoolboard', x: CO.x - 0.8, y: 1.1, z: Z0 + 3.4, r: 1.5, room: ROOM, label: 'Read the blackboard' });
  SC = { seats, visitorSeat, deskSeat, board: BD, hands: [hH, hM], bucket, water, drip, stain, books, door: { x: CO.x, y: 0.05, z: Z1 - 1.2, yaw: Math.PI } };
  (G.tickers ||= []).push((dt) => tick(G, dt));
  return SC;
}

// ------------------------------------------------------------------ every frame: the clock, the drip; and leaving by other means
function tick(G, dt) {
  if (!SC) return;
  const m = ((G.clock.minute % 1440) + 1440) % 1440;
  SC.hands[0].rotation.z = -((m / 60) % 12) / 12 * Math.PI * 2; SC.hands[1].rotation.z = -(m % 60) / 60 * Math.PI * 2;
  if (!visit) return;
  if (SC.bucket.visible) { const d = SC.drip; d.position.y -= dt * 2.4; if (d.position.y < 0.22) { d.position.y = H - 0.1; bus.emit('sfx', 'drip'); } }
  // gone by other means (the phone, a car): the room empties behind you
  const p = G.player.body.pos; if (Math.hypot(p.x - CO.x, p.z - CO.z) > 40) leave(G, true);
}

// ------------------------------------------------------------------ the people in the room today
const NAMES = { f: ['Anna', 'Grietje', 'Lotte', 'Mary', 'Sanne', 'Clara', 'Hester', 'Wies', 'Ida', 'Rose', 'Femke', 'Nell', 'Tilly', 'Ada', 'Bep'], m: ['Pieter', 'Jan', 'Tom', 'Kees', 'Willem', 'Hugo', 'Ned', 'Bram', 'Sam', 'Joost', 'Abel', 'Teun', 'Harry', 'Floris', 'Wout'] };
const SURN = ['de Vries', 'Bakker', 'Visser', 'Smit', 'Hartog', 'Mulder', 'Brink', 'Vos', 'Quick', 'Ten Eyck', 'Delamater', 'Hasbrouck', 'Schoonmaker', 'Oosterhout', 'Kip', 'Elting'];
function teacherOf(key) { const r = rng('teacher:' + key), fem = r() < 0.6, sur = r.pick(SURN), first = r.pick(fem ? ['Margaretha', 'Johanna', 'Cornelia', 'Elisabeth', 'Hester', 'Agnes'] : ['Hendrik', 'Cornelis', 'Thomas', 'Abraham', 'Jacob', 'Samuel']);
  return { fem, name: `${first} ${sur}`, call: `${fem ? (r() < 0.5 ? 'Miss' : 'Mrs') : 'Mr'} ${sur}`, seed: 70000 + (hashStr(key) % 9000) }; }
function childLook(seed, fem, age) {
  const L0 = randomLook(seed, { fem }), r = rng('kid:' + seed);
  L0[4] = fem ? 1.27 + r() * 0.2 : 1.28 + r() * 0.22; L0[5] = 0.86 + r() * 0.1; L0[8] = r() < 0.1 ? 1 : 0; L0[10] = 0; L0[18] = 0; L0[21] = 1;
  L0[1] = r.pick([0x2c3a5a, 0x5a3a2a, 0x3d4a36, 0x6a2a2a, 0x4a4a52, 0x2a2a30, 0x7a6a50]);
  // a child's hair: never grey, never thinning; darker with darker skin, as it runs in families
  const dark = [0x9c6644, 0x7a4d32, 0x583624].includes(L0[0]);
  L0[3] = dark ? r.pick([0x140f0c, 0x1a1410, 0x2b1d14]) : r.pick([0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45, 0xb9925e, 0xc9a66b, 0x7a3b1e, 0x2b1d14]);
  L0[7] = fem ? r.pick([4, 4, 0, 1, 2]) : r.pick([0, 0, 1, 5]);
  if (fem) L0[19] = 0; else L0[11] = r.pick([4, 5, 6, 6]);
  return L0;
}
function people(G) {
  const V = visit, S = SC, hrs = hoursNow(G), T = teacherOf(V.key), r = rng('class:' + V.key + ':' + G.career.s.day);
  const tl = randomLook(T.seed, { fem: T.fem }); tl[18] = 0.45 + rng('tage' + V.key)() * 0.35;
  const t = G.cast.spawn({ id: 'school:teacher', name: T.name, title: `Teaches at the ${bare(V.name)}`, role: 'public', seed: T.seed, look: tl, party: 'IND', x: CO.x - 0.9, y: DAIS, z: Z0 + 1.7 });
  t.doing = 'teaching'; t.call = T.call; V.teacher = t; V.people.push(t);
  if (hrs.class) { t.script = { type: 'spot', key: 'school:teacher', x: CO.x - 0.9, y: DAIS, z: Z0 + 1.7, yaw: 0 }; t.placeAt(t.script); }
  else { const g = { type: 'seat', key: 'school:teacher', seat: S.deskSeat }; t.script = g; t.placeAt(g); t.doing = 'marking'; }
  V.kids = [];
  if (!hrs.class) return;
  const n = 16 + Math.floor(r() * 4), order = S.seats.map((_, i) => i).sort((a, b) => (hashStr(V.key + a) % 97) - (hashStr(V.key + b) % 97)).slice(0, n);
  for (const i of order) {
    const seat = S.seats[i]; if (seat.taken) seat.taken = null;
    const fem = (hashStr(V.key + ':' + i) & 1) === 1, seed = 80000 + (hashStr(V.key + ':kid:' + i) % 9000), nm = (fem ? NAMES.f : NAMES.m)[hashStr('n' + V.key + i) % 15] + ' ' + SURN[hashStr('s' + V.key + i) % SURN.length];
    const k = G.cast.spawn({ id: 'school:kid' + i, name: nm, title: `A pupil at the ${bare(V.name)}`, role: 'public', seed, look: childLook(seed, fem), party: 'IND', x: seat.x, y: 0, z: seat.z });
    k.child = true; k.doing = 'at lessons'; k.script = { type: 'seat', key: 'school:kid' + i, seat }; k.placeAt(k.script); k.onAir = { look: null, talk: 0 };
    V.kids.push(k); V.people.push(k);
  }
  t.onAir = { look: null, talk: 0 };
}
function dress(G) {   // the room as this school has it: the roof, the books, the board
  const S = SC, sch = visit.sch, leak = !sch.roof;
  for (const m of [S.bucket, S.water, S.drip, S.stain]) m.visible = leak;
  S.books.count = sch.books >= 1 ? S.seats.length : Math.ceil(S.seats.length / 2);
  if (sch.books < 1) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let j = 0; S.seats.forEach((st, i) => { if (i % 2) return; m4.compose(new THREE.Vector3(st.desk.x + 0.33, 0.7, st.desk.z + 0.02), q, new THREE.Vector3(1, 1, 1)); S.books.setMatrixAt(j++, m4); }); S.books.instanceMatrix.needsUpdate = true; }
  else { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); S.seats.forEach((st, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i % 3 - 1) * 0.2); m4.compose(new THREE.Vector3(st.desk.x + (i % 2 ? 0.1 : -0.12), 0.7, st.desk.z + 0.03), q, new THREE.Vector3(1, 1, 1)); S.books.setMatrixAt(i, m4); }); S.books.instanceMatrix.needsUpdate = true; }
  const dt = dateOf(G.career.s.day), hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.hour];
  const les = subj ? pickLesson(G, subj) : null;
  paintBoard(les ? les.board.slice(0, 1) : ['Good morning, class.'], les ? `${SUBJECT_NAME[subj]}: ${les.t}` : visit.name, `${dt.weekday} ${dt.dom} ${dt.month}`);
}
function pickLesson(G, subj) { const all = lessons(G)[subj] || []; return all.length ? all[(G.career.s.day + hashStr(visit?.key || '')) % all.length] : null; }
function paintBoard(lines, title, date) {
  const c = SC.board.cx, w = 1024, h = 302;
  c.fillStyle = '#1f2b25'; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.03; c.fillStyle = '#e8e8e0'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(90 + (i * 137) % 860, 40 + (i * 89) % 230, 150, 9, ((i % 5) - 2) * 0.06, 0, 6.3); c.fill(); } c.globalAlpha = 1;   // the duster's wipes
  c.fillStyle = 'rgba(244,242,232,.94)'; c.textBaseline = 'alphabetic';
  if (title) { c.font = 'italic 600 34px Georgia, serif'; c.textAlign = 'left'; c.fillText(title, 34, 50); c.fillRect(34, 60, Math.min(620, c.measureText(title).width), 2.5); }
  if (date) { c.textAlign = 'right'; c.font = 'italic 26px Georgia, serif'; c.fillText(date, w - 30, 46); }
  c.textAlign = 'left'; c.font = '31px Georgia, serif';
  lines.slice(-5).forEach((t, i) => c.fillText(t, 50, 110 + i * 40));
  SC.board.tex.needsUpdate = true;
}

// ------------------------------------------------------------------ in and out by the door
export async function enterSchool(G, sp) {
  const hrs = hoursNow(G);
  if (!hrs.open) { G.ui.toast(`${sp.label}. ${hrs.why}`, 6000); return; }
  const S = build(G), p = G.player.body.pos, key = sp.key || 'school:esopus', name = sp.label || 'The Common School';
  await G.ui.fade(true, 380);
  try {
    leave(G, true);
    visit = G.inSchool = { key, name, town: sp.town || sp.state || 'Esopus', sch: schoolOf(G, key, name), out: { x: p.x, y: p.y, z: p.z, yaw: G.player.yaw + Math.PI }, people: [], kids: [] };
    const room = G.B.rooms.find((r) => r.key === ROOM); if (room) { room.name = name; room.sub = `${visit.town} \u00b7 ${hrs.class ? 'lessons on' : 'between lessons'}`; }
    G.teleport(S.door.x, S.door.y, S.door.z, Math.PI);
    people(G); dress(G);
  } catch (e) { console.warn('school', e); G.errors?.push(String(e?.stack || e)); }
  await sleep(250); await G.ui.fade(false, 500);
  G.ui.toast(hrs.class ? `${name}. ${visit?.teacher?.call || 'The teacher'} is at the blackboard; twenty heads turn, and turn back.` : `${name}. ${hrs.why}`, 6000);
}
export function leave(G, quiet) {
  if (!visit) return;
  if (L) endLesson(G, true);
  for (const n of visit.people) { try { if (n.seat) n.seat.taken = null; G.cast.remove(n); } catch (e) { n.placeAt?.({ type: 'gone', key: 'gone' }); } }
  const o = visit.out; visit = G.inSchool = null;
  if (!quiet) G.teleport(o.x, o.y, o.z, o.yaw);
}
export async function exitSchool(G) { await G.ui.fade(true, 350); leave(G); await sleep(200); await G.ui.fade(false, 450); }
export const inSchool = () => visit;

// ------------------------------------------------------------------ the blackboard, read
export async function boardScene(G) {
  if (!visit) return;
  const hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.hour], les = subj ? pickLesson(G, subj) : null;
  const line = les ? `In chalk, in ${visit.teacher?.call || 'the teacher'}\u2019s round hand: ${SUBJECT_NAME[subj]}: ${les.t}. ${les.board.join('. ')}.` : `The board is wiped but for the date and, in a corner, ${visit.sch.sat ? `a tally the teacher keeps of visitors\u2019 answers: ${visit.sch.right} right of ${visit.sch.asked}.` : 'a child\u2019s drawing of the river over the wharf.'}`;
  await G.ui.say({ name: 'The blackboard', role: visit.name, line, choices: [{ t: 'Step back' }] }); G.ui.endTalk();
}

// ------------------------------------------------------------------ face to face: the camera on them, their eyes on you, the mouth going
async function faceTo(G, n, fn) {
  const { player, camRig } = G;
  if (!n || G.talking) return fn();
  G.talking = n; n.hold?.(true);
  const seated = player.state === 'seat', you = () => { const h = player.head; return { x: h.x, y: h.y, z: h.z }; };
  n.onAir ||= { look: null, talk: 0 }; const was = n.onAir.look; n.onAir.look = you();
  if (!seated) { player.state = 'talk'; player.talkTo = n.pos; }
  camRig._resume = camRig.mode === 'first' ? 'first' : 'third';
  camRig.talk = { me: player.head, them: G.talkHead.copy(n.head), side: 1, npc: n }; camRig.setMode('talk', 0.6);
  try { return await fn((line) => { n.onAir.talk = Math.min(5, 0.8 + String(line).length * 0.035); n.onAir.look = you(); }); }
  finally {
    if (!seated && player.state === 'talk') { player.state = 'walk'; player.talkTo = null; }
    camRig.setMode(camRig._resume || 'third', 0.6); G.talking = null; n.hold?.(false); n.onAir.look = was; n.onAir.talk = 0;
  }
}

// ------------------------------------------------------------------ the teacher: the school, and what it wants
export async function headScene(G) {
  if (!visit) return;
  const C = G.career, s = C.s, sch = visit.sch, t = visit.teacher, call = t?.call || 'The teacher';
  const roofCost = 120, bookCost = Math.round(sch.roll * 0.5);
  let line = `${hoursNow(G).class ? `${call} leaves the class to their slates for a moment.` : `${call} puts down the pen.`} \u201cYou are very welcome. What would you like to know?\u201d`;
  await faceTo(G, t, async (mouth) => { try {
    for (let g = 0; g < 8; g++) {
      mouth(line);
      const ch = [{ t: 'How is the school?', sub: 'The roll, the rooms, the teachers' }];
      if (!sch.roof && !sch.roofDue) ch.push({ t: `Pay for the roof yourself \u00b7 ${fmt(roofCost)}`, sub: 'Slates and a roofer this week; the bucket goes', dis: (s.cash || 0) < roofCost, k: 'roof' }, { t: 'Take the roof to the county school board', sub: 'The County Building; it may be weeks', k: 'county' });
      if (sch.books < 1) ch.push({ t: `A reader for every child \u00b7 ${fmt(bookCost)}`, sub: `${sch.roll} readers; no more sharing`, dis: (s.cash || 0) < bookCost, k: 'books' });
      ch.push({ t: 'What do the children learn here?' }, { t: 'Thank you. Goodbye' });
      const i = await G.ui.say({ name: t?.name || 'The teacher', role: `Teaches at the ${bare(visit.name)}`, line, choices: ch, npc: t });
      if (i == null || typeof i === 'object' || i >= ch.length - 1) break;
      const c = ch[i];
      if (i === 0) line = `\u201c${sch.roll} on the roll, in ${sch.rooms} rooms, with ${sch.teachers} of us to teach them. ${sch.roof ? 'The roof is sound, thank heaven.' : sch.roofDue ? 'The county says the roofers are coming. We have heard that before.' : 'The roof over this room came off in the storm and the slates are still in the yard: we keep a bucket under the worst of it.'} ${sch.books >= 1 ? 'Every child has a reader.' : 'They share the readers, two to a desk, and the youngest learn their letters from the older ones\u2019 books upside down.'}${sch.sat ? ` You have sat in ${sch.sat === 1 ? 'once' : sch.sat + ' times'}; you have it right ${sch.right} times in ${sch.asked}.` : ''}\u201d`;
      else if (c.k === 'roof') { s.cash = +((s.cash || 0) - roofCost).toFixed(1); sch.roof = 1; bus.emit('sfx', 'coin'); dress(G); C.log(`Paid ${fmt(roofCost)} from your own purse for the roof of the ${bare(visit.name)}.`, 'town'); C.nudge('approval', 0.2, 0, 100); line = `\u201cThat is\u2026 thank you. The children will tell their parents, and the parents will tell everyone.\u201d The roofer comes on Thursday; the bucket is taken away now.`; }
      else if (c.k === 'county') { sch.roofDue = s.day + 4 + Math.floor(rng('cty' + s.day)() * 6); sch.roofOk = rng('cty2' + s.day)() < 0.6; C.note(`Took the roof of the ${bare(visit.name)} to the county school board.`); line = `\u201cThe school board sits in the County Building. If you press them they may move. They have not moved for us.\u201d (The board will answer by day ${sch.roofDue}.)`; }
      else if (c.k === 'books') { s.cash = +((s.cash || 0) - bookCost).toFixed(1); sch.books = 1; bus.emit('sfx', 'coin'); dress(G); C.log(`Bought a reader for every child at the ${bare(visit.name)}, ${fmt(bookCost)}.`, 'town'); C.nudge('approval', 0.15, 0, 100); line = `\u201cA reader each. They will not believe it.\u201d The crate comes from the bookseller in the afternoon; you can see them on the desks.`; }
      else line = `\u201cReading and writing first thing, at nine. Sums at ten. The natural world at eleven. After dinner, the country: how it is governed, at one; and its geography at two. They go home at three.\u201d`;
    }
  } finally { G.ui.endTalk(); } });
}

// ------------------------------------------------------------------ a word with one of the children
// They are children: they talk about their lessons, the bucket, the readers, the yard, and what they mean to be.
const WANTS = ['keep the ferry, like my father', 'teach, like {t}', 'play for the Kings', 'drive the mail van to every town', 'build a bridge bigger than Kings Bend',
  'be a doctor at the county clinic', 'have a bakery with my name over the door', 'sail to the Salt Isles and back', 'mend engines', 'be a reporter and ask everybody questions', 'keep bees', 'run the railway'];
export async function childScene(G, n) {
  if (!visit) return;
  const r = rng('kid:' + n.id + ':' + G.career.s.day), first = n.name.split(' ')[0], sch = visit.sch, call = visit.teacher?.call || 'the teacher';
  const hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.hour], les = subj ? pickLesson(G, subj) : null, whisper = !!hrs.class;
  const want = r.pick(WANTS).replace('{t}', call);
  let line = whisper ? `\u201cWe\u2019re not meant to talk in lessons,\u201d ${first} whispers, with one eye on ${call}.` : `\u201cHello.\u201d ${first} looks up at you, then at the others, to see if they are watching.`;
  const seen = new Set();
  await faceTo(G, n, async (mouth) => { try {
    for (let g = 0; g < 6; g++) {
      mouth(line);
      const ch = [{ t: 'What are you learning?', k: 'learn' }, { t: 'What do you want to be?', k: 'want' }, { t: 'Is it a good school?', k: 'school' }, { t: whisper ? 'Back to your lesson, then' : 'Goodbye', k: 'bye' }].filter((c) => !seen.has(c.k));
      const i = await G.ui.say({ name: n.name, role: `A pupil at the ${bare(visit.name)}`, line, choices: ch, npc: n });
      if (i == null || typeof i === 'object' || ch[i]?.k === 'bye') break;
      const k = ch[i].k; seen.add(k);
      if (k === 'learn') line = les ? `\u201c${SUBJECT_NAME[subj]}. ${les.board[0]}.\u201d ${first} thinks about it. \u201c${r() < 0.5 ? 'It\u2019s easy when you do it slowly.' : 'I knew it yesterday and then I forgot it.'}\u201d` : `\u201cSums this morning, and the country after dinner. We had to learn all the states. I can do the coast ones.\u201d`;
      else if (k === 'want') line = `\u201cI\u2019m going to ${want}.\u201d A pause. \u201cMy mother says I have to finish school first.\u201d`;
      else line = !sch.roof ? `\u201cThe roof leaks. We put the bucket under it and it goes plink all through sums.\u201d ${first} grins. \u201cI like it, really.\u201d` : sch.books < 1 ? `\u201cWe have to share the readers. ${r.pick(NAMES.f)} turns the page before I\u2019ve finished.\u201d` : `\u201cIt\u2019s all right. We\u2019ve got new readers. Mine still smells new.\u201d`;
    }
  } finally { G.ui.endTalk(); } });
}

// ------------------------------------------------------------------ the lesson, watched the way a sitting is
const WATCH_CSS = 'body.watching #subtitle{display:none!important}#watch{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(760px,94vw);z-index:20;background:rgba(12,10,8,.82);color:#f1e7cf;border:1px solid rgba(232,207,150,.35);border-radius:10px;padding:10px 14px;font:14px/1.45 var(--serif,Georgia,serif)}#watch .t{font:600 11px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#e8cf96;margin-bottom:4px}#watch .ln{opacity:.6;margin:2px 0}#watch .ln:last-child{opacity:1}#watch .ln b{color:#e8cf96;font-weight:600}#watch .a{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#watch button{font:600 12px system-ui;color:#f1e7cf;background:rgba(60,48,26,.8);border:1px solid #e8cf96;border-radius:6px;padding:6px 10px;cursor:pointer}';
const CLASS_CSS = 'body.inclass #hud,body.inclass #minimap,body.inclass #reticle,body.inclass #prompt,body.inclass #speedo,body.inclass #ltpill,body.inclass #waypoint{display:none!important}'
  + '#watch .q{margin:6px 0 2px;font:600 14px system-ui;color:#fff}#watch .ans{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}#watch .ans button{text-align:left;font:500 13px system-ui;padding:8px 10px}'
  + '#watch .ok{color:#9be39b}#watch .no{color:#f0a090}#watch .tally{float:right;font:600 11px system-ui;color:#c9c4b8;letter-spacing:.06em}';
function shot(G, kind, who) {
  const S = SC, t = visit.teacher;
  let o;
  if (kind === 'teacher' && t) { const h = headOf(t); o = { pos: V3(h.x + 0.85, h.y + 0.02, h.z + 2.2), look: V3(h.x, h.y - 0.08, h.z), fov: 34 }; }
  else if (kind === 'board') o = { pos: V3(CO.x + 0.4, 1.95, Z0 + 4.6), look: V3(CO.x - 0.6, 1.75, Z0), fov: 50 };
  else if (kind === 'pupil' && who) { const h = headOf(who), ax = Math.abs(who.pos.x - CO.x) < 0.05 ? CO.x + 1.2 : (who.pos.x > CO.x ? (who.pos.x < CO.x + 2.4 ? CO.x + 2.4 : CO.x) : (who.pos.x > CO.x - 2.4 ? CO.x - 2.4 : CO.x));
    o = { pos: V3(ax, h.y + 0.22, h.z - 1.35), look: V3(h.x, h.y - 0.06, h.z), fov: 36 }; }
  else if (kind === 'class') o = { pos: V3(CO.x + 4.7, 2.35, Z0 + 1.2), look: V3(CO.x - 0.8, 0.85, CO.z + 2.0), fov: 56 };
  else o = { pos: V3(CO.x - 4.7, 2.6, Z1 - 0.8), look: V3(CO.x + 0.3, 1.3, Z0 + 0.6), fov: 54 };
  G.camRig.setShot(o, 0.01);
}
function say(G, n, text, tag) {   // a line: the mouth moves, the others look at whoever speaks, it goes up at the foot, it is spoken
  const ms = clamp(1600 + text.length * 55, 2400, 9000);
  if (n) { n.onAir ||= { look: null, talk: 0 }; n.onAir.talk = ms / 1000; const h = headOf(n); for (const k of visit.kids) if (k !== n) k.onAir.look = h; }
  if (n === visit.teacher && L?.to) n.onAir.look = L.to;
  G.voices?.say(n ? { id: n.id, name: n.name, look: n.look } : { id: 'x' }, text, { interrupt: true });
  if (L?.box) {
    const d = el('div', { class: 'ln' }, el('b', {}, (tag || n?.call || n?.name?.split(' ')[0] || '') + ': '), el('span', {}, text));
    L.lines.append(d); while (L.lines.children.length > 3) L.lines.firstChild.remove();
  }
  return ms;
}
function wait(ms) { return new Promise((res) => { const t0 = performance.now(); const f = () => { if (!L || L.stop) return res('stop'); if (L.skip) { L.skip = false; return res('skip'); } if (performance.now() - t0 >= ms) return res('ok'); setTimeout(f, 60); }; f(); }); }
function ask(G, q, opts) {   // the question put to you: four answers in the panel, in a shuffled order
  return new Promise((res) => {
    if (!L?.box) return res(-1);
    const order = opts.map((_, i) => i).sort((a, b) => (hashStr(q + a + G.career.s.day) % 13) - (hashStr(q + b + G.career.s.day) % 13));
    const box = el('div', { class: 'ans' }), acts = L.acts; let done = false; acts.style.display = 'none';
    const fin = (i) => { if (done) return; done = true; L?.qbox?.replaceChildren(); acts.style.display = ''; res(i); };
    for (const i of order) box.append(el('button', { type: 'button', onclick: () => fin(i) }, opts[i]));
    L.qbox.replaceChildren(el('div', { class: 'q' }, q), box);
    setTimeout(() => box.querySelector('button')?.focus?.(), 60);
    const chk = () => { if (done) return; if (!L || L.stop) { fin(-1); return; } setTimeout(chk, 150); }; chk();
  });
}
export async function lessonScene(G) {
  if (!visit || L) return;
  const hrs = hoursNow(G), subj = SUBJECT_BY_HOUR[hrs.hour];
  if (!hrs.class || !subj || !visit.kids.length) { G.ui.toast(hrs.why || 'No lesson this hour. Lessons are nine till twelve and one till three.', 5000); return; }
  const les = pickLesson(G, subj), C = G.career, s = C.s, sch = visit.sch, t = visit.teacher;
  for (const [id, css] of [['watchCss', WATCH_CSS], ['classCss', CLASS_CSS]]) if (!document.getElementById(id)) { const st = document.createElement('style'); st.id = id; st.textContent = css; document.head.append(st); }
  await G.ui.fade(true, 300);
  L = { les, subj, right: 0, asked: 0, stop: false, skip: false, to: null };
  try { G.player.sitOn(SC.visitorSeat); } catch (e) { G.player.state = 'locked'; }
  G.camRig._resume = G.camRig._resume || 'third'; shot(G, 'front');
  document.body.classList.add('inclass', 'watching');
  const box = el('div', { id: 'watch', role: 'dialog', 'aria-label': 'A lesson' }), tl = el('div', { class: 't' }), tally = el('span', { class: 'tally' }), lines = el('div', { 'aria-live': 'polite' }), qbox = el('div'), acts = el('div', { class: 'a' },
    el('button', { type: 'button', onclick: () => { if (L) L.skip = true; } }, 'Go on'),
    el('button', { type: 'button', onclick: () => endLesson(G) }, 'Leave quietly (Esc)'));
  tl.append(`${visit.name} \u00b7 ${SUBJECT_NAME[subj]} \u00b7 ${les.t}`, tally); box.append(tl, lines, qbox, acts); document.body.append(box);
  const key = (e) => { if (e.code === 'Escape' && !G.ui.busy) { e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); G.input?.edge?.delete('Escape'); endLesson(G); } };
  window.addEventListener('keydown', key, true);
  // get up from the chair (a step, a jump) and you have slipped out
  const watch = setInterval(() => { if (L && !L.stop && G.player.state === 'walk' && !G.ui.busy) endLesson(G); }, 250);
  Object.assign(L, { box, lines, qbox, acts, key, tally, watch });
  G._noMenuOnUnlock = true; G.input?.releaseLock?.(); setTimeout(() => { G._noMenuOnUnlock = false; }, 400);
  const board = [les.board[0]]; paintBoard(board, `${SUBJECT_NAME[subj]}: ${les.t}`, `${dateOf(s.day).weekday} ${dateOf(s.day).dom} ${dateOf(s.day).month}`);
  await G.ui.fade(false, 420);
  const reveal = (b) => { if (b == null) return; while (board.length <= b && board.length < les.board.length) board.push(les.board[board.length]); paintBoard(board, `${SUBJECT_NAME[subj]}: ${les.t}`, `${dateOf(s.day).weekday} ${dateOf(s.day).dom} ${dateOf(s.day).month}`); };
  const r = rng('lesson:' + visit.key + ':' + s.day + ':' + subj), kids = visit.kids, classCentre = V3(CO.x, 1.0, CO.z + 0.8), you = () => { const p = G.player.body.pos; return V3(p.x, p.y + 1.15, p.z); };
  try {
    say(G, t, `Good ${hrs.hour < 12 ? 'morning' : 'afternoon'}, class. We have a visitor at the back, so sit up. ${SUBJECT_NAME[subj]}: ${les.t.toLowerCase()}.`); L.to = you(); t.onAir.look = L.to; shot(G, 'teacher');
    if ((await wait(4200)) === 'stop') return;
    for (const step of les.steps) {
      if (!L || L.stop) return;
      const [k] = step;
      if (k === 'T') { L.to = classCentre; t.onAir.look = L.to; shot(G, r() < 0.4 ? 'board' : r() < 0.6 ? 'teacher' : 'front'); reveal(step[2]); const ms = say(G, t, step[1]); if ((await wait(ms)) === 'stop') return; }
      else if (k === 'Q') {
        const [, q, opts, why, b] = step; L.to = classCentre; t.onAir.look = L.to; shot(G, 'teacher'); reveal(b);
        if ((await wait(say(G, t, q))) === 'stop') return;
        shot(G, 'class'); say(G, null, 'Hands go up all over the room.', 'The class'); if ((await wait(1800)) === 'stop') return;
        const kid = kids[Math.floor(r() * kids.length)], first = kid.name.split(' ')[0], ok = r() < 0.72, ans = ok ? opts[0] : opts[1 + Math.floor(r() * (opts.length - 1))];
        L.to = headOf(kid); t.onAir.look = L.to; say(G, t, `Yes, ${first}?`); if ((await wait(1400)) === 'stop') return;
        shot(G, 'pupil', kid); if ((await wait(say(G, kid, ans.charAt(0).toUpperCase() + ans.slice(1) + (ok ? '.' : '?'), first))) === 'stop') return;
        shot(G, 'teacher'); if ((await wait(say(G, t, ok ? `Good, ${first}. ${why}` : `Not quite, ${first}. ${why}`))) === 'stop') return;
      }
      else if (k === 'Y') {
        const [, q, opts, why, b] = step; reveal(b); L.to = you(); t.onAir.look = L.to; shot(G, 'teacher');
        for (const kd of kids) kd.onAir.look = r() < 0.6 ? you() : null;
        if ((await wait(say(G, t, `And our visitor. ${q}`))) === 'stop') return;
        const i = await ask(G, q, opts); if (i < 0 || !L || L.stop) return;
        L.asked++; const ok = i === 0; if (ok) L.right++;
        say(G, null, opts[i], 'You'); shot(G, 'teacher'); await wait(900);
        if ((await wait(say(G, t, ok ? `Quite right. ${why}` : `Not quite. ${why}`))) === 'stop') return;
        L.tally.textContent = `Your answers: ${L.right} of ${L.asked}`;
      }
    }
    reveal(les.board.length - 1);
    bus.emit('sfx', 'schoolbell'); shot(G, 'front'); say(G, t, 'That is the bell. Books away, quietly. Thank you for sitting in with us.');
    await wait(3600);
    endLesson(G, false, true);
  } catch (e) { console.warn('lesson', e); G.errors?.push(String(e?.stack || e)); endLesson(G, true); }
}
function endLesson(G, quiet, done) {
  if (!L) return;
  const l = L; l.stop = true; L = null; clearInterval(l.watch);
  G.voices?.stop?.();
  window.removeEventListener('keydown', l.key, true); l.box?.remove();
  document.body.classList.remove('inclass', 'watching');
  if (G.camRig.mode === 'shot') G.camRig.clearShot(quiet ? 0.01 : 0.5);
  try { if (G.player.state === 'seat') G.player.stand(); else if (G.player.state === 'locked') G.player.state = 'walk'; } catch (e) { G.player.state = 'walk'; }
  for (const k of visit?.kids || []) if (k.onAir) { k.onAir.look = null; k.onAir.talk = 0; }
  if (!visit) return;
  // what you sat through, and what you got right, kept: the school's tally and your own
  const C = G.career, s = C.s, sch = visit.sch;
  if (l.asked || done) {
    sch.sat++; sch.asked += l.asked; sch.right += l.right; sch.lessons.unshift({ d: s.day, subj: l.subj, t: l.les.t, right: l.right, asked: l.asked }); if (sch.lessons.length > 30) sch.lessons.length = 30;
    const me = (s.learned ||= { lessons: 0, right: 0, asked: 0, topics: {} }); me.lessons++; me.right += l.right; me.asked += l.asked; me.topics[l.les.t] = (me.topics[l.les.t] || 0) + 1;
    C.log(`Sat in on ${SUBJECT_NAME[l.subj].toLowerCase()} (${l.les.t.toLowerCase()}) at the ${bare(visit.name)}${l.asked ? `: ${l.right} of ${l.asked} right` : ''}.`, 'town');
    // a member in the schoolroom, once a week, is noticed
    const wk = Math.floor(s.day / 7);
    if (done && s.office && s.office !== 'none' && sch.wk !== wk) { sch.wk = wk; C.nudge('approval', 0.2, 0, 100); C.wire(`${G.isHead ? `The ${G.headTitle}` : 'The member for the district'} sat at the back of a ${SUBJECT_NAME[l.subj].toLowerCase()} lesson at the ${bare(visit.name)}, and answered when asked`, 'The Commonwealth Courier'); }
    if (!quiet) G.ui.toast(l.asked ? `${l.les.t}: ${l.right} of ${l.asked} right.${l.right < l.asked ? ' The board still has the working on it.' : ''}` : `You slip out at the back. ${l.les.t} goes on without you.`, 5500);
  }
}
// (for the test harness: what the room and the lessons hold)
export const _SC = () => SC;
export const _lessons = (G) => lessons(G);
