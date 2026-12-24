// The lawbook: where bills come from. A bill is not a word pulled from a hat; it is written because something in the
// country is wrong, or someone wants something, and it says exactly what it does, in figures, to whom, and who pays.
// Each kind of law here has the conditions that call it up (bread dear, men out of work, the river up, a hostile
// realm, a short treasury, a state in unrest), its own provisions with their own numbers, the states and interests it
// helps and hurts, a cost, a position on the four axes that follows from what it does, the arguments made for and
// against it in its own terms, what an undecided member would want for their vote, and what it changes once it is law.
// Every bill is drawn fresh from the state of the country on the morning it is introduced.
import { fiscFor } from './fiscal.js';
import { clamp } from '../util.js';
import { REALMS } from './state.js';
import { enliven } from './corpus.js';

const fmtF = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const pick = (r, a) => a[Math.floor(r() * a.length)];
const between = (r, a, b, step = 1) => Math.round((a + r() * (b - a)) / step) * step;

// what the country looks like this morning, as a bill-writer reads it
export function worldNow(C) {
  const s = C.s, E = s.eco || {}, R = s.realms || {};
  const worst = Object.entries(R).sort((a, b) => a[1] - b[1])[0] || ['reach', 0];
  const st = (C.seed.states || []).slice().sort((a, b) => (b.unrest || 0) - (a.unrest || 0));
  return {
    bread: Number(s.bread || 2.4), unemp: E.unemp ?? 0.08, flood: s.flood || 0, treasury: s.money?.treasury ?? 3000,
    hostile: worst[1], realm: worst[0], unrest: st[0]?.unrest || 0, restless: st[0]?.n, mood: s.mood || 0,
    season: C.seed.wx?.s || 'summer', laws: new Set((s.statute || []).filter((x) => /signed|carried|law/.test(x.fate || '')).map((x) => x.kind || x.title)),
    states: (C.seed.states || []).map((x) => x.n),
  };
}

// states by what they live on (from the atlas notes); a bill names the ones it reaches
const LIVES = {
  docks: /dock|port|harbou?r|passes through/i, ships: /shipyard|ship/i, grain: /grain|corn|wheat|prairie|hogs/i, dairy: /dairy|marsh/i,
  coal: /coal|seam|steel|foundr/i, flood: /flood|delta|reclaimed/i, timber: /timber/i, silver: /silver|mountain/i, gas: /gas/i,
  mills: /mill|market town/i, banks: /bank|insurance|commercial/i, arms: /arms|ordnance/i, unions: /union/i, fish: /fish/i, cattle: /cattle/i, schools: /universit|school/i,
};
export function statesOf(C, ...kinds) { return (C.seed.states || []).filter((x) => kinds.some((k) => LIVES[k]?.test(x.note || ''))).map((x) => x.n); }

// ------------------------------------------------------------------ the kinds of law
// P: the bill's own figures. Strings with {x} are filled from P.
export const KINDS = [
  { k: 'breadPrice', dom: 'bread', words: ['Bread Price', 'Grain Price', 'Fair Loaf'], kind: ['Act', 'Control Act', 'Relief Act'],
    when: (W) => (W.bread > 2.6 ? 3 : W.bread > 2.3 ? 0.4 : 0.02) + (W.bread > 3 ? 3 : 0),
    pos: { econ: -40, lib: -5, def: 0, wel: 55 }, fx: { mill: -0.02, farm: -0.01 }, gov: { breadAid: 0.2 }, does: 'holds the loaf at a fixed price',
    gain: ['unions', 'docks'], lose: ['grain', 'mills'], orgsFor: ['teamsters'], orgsAgainst: ['grange', 'chamber'],
    make: (r, W) => ({ price: Math.max(1.6, W.bread * (0.82 + r() * 0.1)).toFixed(2), months: between(r, 3, 9), mills: between(r, 4, 12) }),
    clauses: ['the standard loaf held at {price} in every market for {months} months', 'millers compensated from the Treasury for every bushel sold under cost', 'an inspector for every {mills} mills, with power to open the books', 'hoarding grain above a season\u2019s need made an offence'],
    cost: (P) => 300 + P.months * 60,
    pro: ['Bread at {price} for {months} months is the difference between a family eating and a family queuing. Nobody in this building has queued.', 'It costs the Treasury. Hunger costs more, and it does not stay in the bakeries.', 'The millers are paid for every bushel. Nobody is robbed; somebody is simply prevented from robbing.'],
    con: ['Fix the price of bread below what it costs to bake and you get no bread at any price. Ask anybody who lived through the last ration.', 'An inspector in every mill with the power to open the books. Today it is the millers; tomorrow it is anyone with a ledger.', 'The farmers in {lose} carry this, and nobody here has told them.'],
    ask: ['an exemption for the small mills, under {mills} hands', 'the price reviewed by this House every three months, not left to the inspectors', 'the farmers paid the old price for this year\u2019s crop'] },

  { k: 'levee', dom: 'the rivers', words: ['Levee', 'Flood Control', 'River Defences'], kind: ['Act', 'Works Act', 'Appropriation'],
    when: (W) => (W.flood > 0.2 ? 4 : 0.6),
    pos: { econ: 10, lib: 0, def: 5, wel: 45 }, fx: { works: 0, town: 0.01, farm: 0.02 }, gov: { relief: 15 }, does: 'raises the levees and pays the men who build them',
    gain: ['flood'], lose: ['banks'], orgsFor: ['grange', 'teamsters'], orgsAgainst: ['under'],
    make: (r) => ({ miles: between(r, 40, 220, 10), feet: between(r, 4, 9), wage: between(r, 2, 4) }),
    clauses: ['{miles} miles of levee raised {feet} feet along the lower rivers', 'the work given first to men of the flooded counties, at {wage} guilders a day', 'a River Board in each state, answerable to this Congress', 'no building on the flood plain below the new line'],
    cost: (P) => P.miles * 7,
    pro: ['The river comes up every spring. We pay for it every spring. Pay for it once, in earth, and stop paying in coffins.', '{miles} miles, {feet} feet higher, and the men who lost their fields are the ones paid to build it.', 'Ask Esopus what the last flood cost. The answer is more than this bill.'],
    con: ['{cost} for {miles} miles of mud. The states that flood should raise their own banks; we all pay for their choice of where to live.', 'No building below the line: that is half of somebody\u2019s town, made worthless by an act of this House.', 'A River Board in every state is a payroll in every state. The river will not notice the payroll.'],
    ask: ['the first {miles} miles in my state', 'compensation for the land under the new line', 'the River Board for my state appointed from my state'] },

  { k: 'works', dom: 'public works', words: ['Public Works', 'Roads and Bridges', 'Employment'], kind: ['Act', 'Relief Act', 'Programme Act'],
    when: (W) => (W.unemp > 0.09 ? 3.5 : 0.6) + (W.unemp > 0.13 ? 2 : 0),
    pos: { econ: -15, lib: 0, def: 0, wel: 60 }, fx: { town: 0.02, coal: 0.01 }, gov: { relief: 30 }, does: 'puts the out-of-work on the roads at a day wage',
    gain: ['coal', 'unions'], lose: ['banks'], orgsFor: ['teamsters', 'freight'], orgsAgainst: ['chamber'],
    make: (r) => ({ men: between(r, 20, 80, 5), wage: between(r, 2, 4), years: between(r, 1, 3) }),
    clauses: ['{men},000 men taken on for roads, bridges and post offices for {years} years', 'a day wage of {wage} guilders, paid weekly, in the men\u2019s own county', 'contracts let in the open, by sealed bid', 'no man taken on who already holds a job'],
    cost: (P) => P.men * 12 * P.years,
    pro: ['{men} thousand men on a wage by the autumn. That is {men} thousand families buying shoes on Main Street.', 'The roads need building whether we are clever or not. Better now, while the men are idle and the iron is cheap.', 'Ask the men in {gain} who have been out since the seams closed whether they want a dole or a shovel.'],
    con: ['We borrow to dig holes, and the holes are still there when the money is gone.', 'A day wage of {wage} from the Treasury draws men off the farms at harvest. Somebody in {lose} will pay for that.', 'Sealed bids. Every contractor in this town already knows the seal.'],
    ask: ['a bridge in my district on the first list', 'the wage paid at the county rate, not the capital\u2019s', 'the contracts kept to firms from the state where the work is'] },

  { k: 'tariff', dom: 'trade', words: ['Tariff', 'Home Industry', 'Customs'], kind: ['Act', 'Revision Act', 'Schedule Act'],
    when: (W) => 1 + (W.unemp > 0.1 ? 1 : 0) + (W.hostile < -30 ? 1 : 0),
    pos: { econ: -25, lib: -5, def: 15, wel: 10 }, fx: { arms: 0.02, coal: 0.03, ship: -0.03, dock: -0.03 }, gov: {}, does: 'raises the duty on foreign iron and cloth',
    gain: ['coal', 'mills', 'arms'], lose: ['docks', 'ships', 'banks'], orgsFor: ['ordnance'], orgsAgainst: ['freight', 'chamber', 'teamsters'],
    make: (r) => ({ duty: between(r, 8, 30), goods: pick(r, ['iron and steel', 'cloth and yarn', 'tools and machines', 'glass, paper and ink']) }),
    clauses: ['a duty of {duty} in the hundred on foreign {goods}', 'the duty lowered by a fifth each year after the third', 'a Tariff Board to hear complaints from the trade', 'goods from friendly realms admitted at half the duty'],
    cost: (P) => -P.duty * 12,
    pro: ['Every bolt of {goods} we buy abroad is a wage we pay abroad. {duty} in the hundred brings the wage home.', 'The foundries in {gain} were closed by cheaper {goods} from over the water, not by any fault of the men.', 'It raises money and it raises jobs. Name another bill that does both.'],
    con: ['A duty is a tax on every family that buys {goods}, paid so that a few mills need not try harder.', 'The docks in {lose} handle the {goods} this bill keeps out. You are trading their jobs for somebody else\u2019s.', 'The realms will answer with a duty of their own on our grain. Then the farmers will learn what this House did.'],
    ask: ['the duty at half on anything my state cannot make', 'a five-year limit written in, not left to the Board', 'the docks compensated from the duty'] },

  { k: 'incomeTax', dom: 'the revenue', words: ['Revenue', 'Income Tax', 'Treasury'], kind: ['Act', 'Reform Act', 'Measure'],
    when: (W) => (W.treasury < 1500 ? 3.5 : 0.5) + (W.treasury < 0 ? 3 : 0),
    pos: { econ: -35, lib: -10, def: 5, wel: 35 }, fx: { _all: -0.006 }, gov: { trust: 0.02 }, does: 'taxes the larger incomes to fill the Treasury',
    gain: ['unions'], lose: ['banks', 'silver', 'gas'], orgsFor: ['grange'], orgsAgainst: ['chamber', 'under', 'freight'],
    make: (r) => ({ rate: between(r, 2, 9), over: between(r, 3, 12) * 1000, top: between(r, 10, 22) }),
    clauses: ['a tax of {rate} in the hundred on income over {over} guilders a year', 'rising to {top} in the hundred on income over ten times that', 'collectors appointed by the Treasury, not the states', 'every return sealed and private, on pain of dismissal'],
    cost: (P) => -(P.rate * 90 + P.top * 20),
    pro: ['The Treasury stands at {treasury}. Somebody pays. This bill asks the people who can.', 'Nobody earning under {over} a year pays a copper of it. That is nine families in ten.', 'We cannot vote for levees and schools on Tuesday and against paying for them on Wednesday.'],
    con: ['Once there is an income tax at {rate}, there is an income tax at whatever the next Congress likes.', 'Collectors from the capital in every county, reading every ledger. The bank houses of {lose} will not be the last to suffer it.', 'Tax the men who hire and you will have fewer men hired.'],
    ask: ['the threshold raised for farmers and small shopkeepers', 'the top rate capped in the act itself', 'the collectors appointed by the states'] },

  { k: 'army', dom: 'the army', words: ['Defence', 'Frontier Defence', 'Army Establishment', 'Militia'], kind: ['Act', 'Appropriation', 'Authorization Act'],
    when: (W) => (W.hostile < -30 ? 3 : 0.7) + (W.hostile < -60 ? 3 : 0),
    pos: { econ: 10, lib: -15, def: 70, wel: -10 }, fx: { arms: 0.08 }, gov: { army: 40 }, does: 'orders guns and men for the frontier',
    gain: ['arms', 'ships', 'coal'], lose: ['grain'], orgsFor: ['ordnance', 'sheriffs'], orgsAgainst: ['liberties', 'grange'],
    make: (r, W) => ({ regts: between(r, 3, 14), guns: between(r, 40, 240, 20), realm: W.realmName || 'the Reach' }),
    clauses: ['{regts} new regiments raised for the frontier facing {realm}', '{guns} field guns ordered from the Republic\u2019s own works', 'no regiment sent abroad without a vote of both chambers', 'a pension for every man who serves five years'],
    cost: (P) => P.regts * 45 + P.guns * 2,
    pro: ['{realm} is moving men up to the line. We can answer with {regts} regiments or with an apology later.', 'The guns are built here, by our own men, in {gain}. Every one of them is a wage.', 'No regiment leaves without a vote of both chambers. That is written into it, for those who fear the generals.'],
    con: ['{regts} regiments is not defence, it is an invitation. {realm} will read it the way we would.', 'Every guilder for a gun is a guilder not spent on the harvest in {lose}.', 'A pension after five years: we are voting for this army\u2019s cost for forty years, not this one.'],
    ask: ['a regiment raised in my state, and garrisoned there', 'the gun contracts spread across the works, not all to one', 'a sunset: the regiments disbanded if the frontier is quiet for two years'] },

  { k: 'treaty', dom: 'trade abroad', words: ['Reciprocal Trade', 'Commerce and Navigation', 'Peace and Commerce'], kind: ['Act', 'Agreement Act'],
    when: (W) => (W.hostile > -40 ? 1.5 : 0.6),
    pos: { econ: 35, lib: 10, def: -30, wel: 0 }, fx: { ship: 0.04, dock: 0.04, fish: 0.02 }, gov: { trust: 0.02 }, does: 'opens the ports to a realm on equal terms',
    gain: ['docks', 'ships', 'grain', 'fish'], lose: ['coal', 'arms'], orgsFor: ['freight', 'chamber', 'teamsters'], orgsAgainst: ['ordnance'],
    make: (r, W) => ({ realm: W.realmName || 'the Isles', cut: between(r, 20, 60, 5) }),
    clauses: ['duties between the Republic and {realm} cut by {cut} in the hundred', 'our grain admitted to {realm} without quota', 'their ships admitted to our ports on the same terms as ours', 'the whole of it suspended if either side arms against the other'],
    cost: (P) => -60,
    pro: ['Our grain into {realm} without a quota. That is a market for every farm in {gain}.', 'Countries that trade do not shoot at each other as often. It is not sentiment; it is accounts.', 'Cut the duty by {cut} in the hundred and the docks will need men by the spring.'],
    con: ['Their ships in our ports on our terms. Their iron in our markets at half the price. The foundries in {lose} can close tomorrow.', 'We are writing a treaty with {realm} into law while they still mass on the line.', 'Suspended if either side arms: and who decides what arming is?'],
    ask: ['a quota kept on {realm}\u2019s iron', 'the treaty reviewed in three years', 'the ports in my state named first'] },

  { k: 'schools', dom: 'the schools', words: ['Common Schools', 'Education', 'Schoolhouse'], kind: ['Act', 'Grant Act', 'Fund Act'],
    when: () => 1.2,
    pos: { econ: -10, lib: 15, def: 0, wel: 45 }, fx: { town: 0.015, print: 0.03 }, gov: {}, does: 'builds schools and pays the teachers',
    gain: ['schools', 'grain'], lose: [], orgsFor: ['liberties', 'grange'], orgsAgainst: ['chamber'],
    make: (r) => ({ houses: between(r, 200, 900, 50), pay: between(r, 30, 70), age: between(r, 11, 14) }),
    clauses: ['{houses} schoolhouses built in counties that have none', 'a teacher\u2019s wage of {pay} guilders a month, paid by the Republic', 'schooling free to the age of {age}', 'no child kept from school for creed or tongue'],
    cost: (P) => P.houses * 0.9 + P.pay * 4,
    pro: ['There are counties in {gain} where the nearest school is a day\u2019s walk. {houses} schoolhouses ends that.', 'Free to {age}. Every factory owner in this country will thank us in ten years and curse us now.', 'No child kept out for creed or tongue. If anyone here objects to that, I would like to hear them say it aloud.'],
    con: ['The Republic paying teachers is the Republic choosing what is taught.', 'Free to {age} means boys off the farm at harvest. The farmers were not asked.', 'A good bill with no money in it. Where is the {cost} coming from?'],
    ask: ['the curriculum left to the counties', 'a school in each of my three poorest counties by name', 'the harvest weeks kept free of school'] },

  { k: 'rail', dom: 'the railways', words: ['Railway', 'Interstate Rail', 'Branch Line'], kind: ['Act', 'Charter Act', 'Regulation Act'],
    when: () => 1.1,
    pos: { econ: 30, lib: 0, def: 5, wel: 5 }, fx: { ship: 0.03, coal: 0.03, farm: 0.02, town: 0.01 }, gov: {}, does: 'lays new line and fixes what the lines may charge',
    gain: ['grain', 'cattle', 'coal'], lose: ['docks'], orgsFor: ['freight', 'chamber'], orgsAgainst: ['teamsters'],
    make: (r) => ({ miles: between(r, 150, 900, 50), rate: between(r, 3, 8), acres: between(r, 4, 20) }),
    clauses: ['{miles} miles of branch line chartered to the grain and cattle counties', 'freight capped at {rate} coppers a ton-mile for farm goods', '{acres} sections of public land granted to the company for each mile laid', 'the line forfeit to the Republic if not running in five years'],
    cost: (P) => P.miles * 0.4,
    pro: ['The farms in {gain} lose a fifth of their crop to the cost of getting it to market. {miles} miles of line ends that.', 'Freight capped at {rate} coppers. The companies get the land; the farmers get the price.', 'Forfeit if not running in five years. Nobody is getting land for a promise.'],
    con: ['{acres} sections a mile. Do the sum: we are giving away a state to build a railway.', 'The barges and the carters in {lose} were not asked what this does to them.', 'A rate cap today is a company in receivership tomorrow, and then the Republic owns a railway it did not want.'],
    ask: ['the line routed through my county seat', 'the land grant halved', 'the rate cap extended to coal'] },

  { k: 'landGrant', dom: 'public land', words: ['Homestead', 'Public Land', 'Settlement'], kind: ['Act', 'Reform Act', 'Opening Act'],
    when: () => 1,
    pos: { econ: 35, lib: 10, def: -5, wel: 15 }, fx: { farm: 0.06 }, gov: {}, does: 'opens the public land to settlers',
    gain: ['grain', 'cattle'], lose: ['timber'], orgsFor: ['grange'], orgsAgainst: ['under'],
    make: (r) => ({ acres: between(r, 80, 320, 40), price: pick(r, ['a shilling', 'two shillings', 'nothing but five years\u2019 work', 'a guilder']), years: between(r, 3, 7) }),
    clauses: ['{acres} acres of public land to any family that will farm it', 'the title for {price} an acre after {years} years on the land', 'timber and minerals reserved to the Republic', 'no holding sold on to a company within ten years'],
    cost: (P) => -40,
    pro: ['{acres} acres for any family that will work it. That is the whole of the promise this country was founded on.', 'No selling to a company for ten years. The land goes to farmers, not to speculators.', 'The young men leaving {gain} for the cities would stay for land of their own.'],
    con: ['Give it away and you have given it away for ever. Our grandchildren will want to know why.', 'The timber counties in {lose} live on that land as it is.', 'Families with {acres} acres and no road, no school and no doctor. We are not settling them; we are abandoning them further out.'],
    ask: ['the timber kept to the timber counties', 'roads built before settlers are sent', 'the holdings in my state given first to men from my state'] },

  { k: 'mines', dom: 'the mines', words: ['Mine Safety', 'Coal Mines', 'Collieries'], kind: ['Act', 'Inspection Act', 'Regulation Act'],
    when: (W) => 0.9 + (W.unrest > 30 ? 1 : 0),
    pos: { econ: -30, lib: 10, def: 0, wel: 50 }, fx: { coal: -0.02, mine: -0.01 }, gov: { trust: 0.02 }, does: 'puts inspectors in the mines and limits the shift',
    gain: ['unions', 'coal'], lose: ['silver', 'gas'], orgsFor: ['teamsters'], orgsAgainst: ['chamber', 'freight'],
    make: (r) => ({ hours: between(r, 8, 10), insp: between(r, 30, 120, 10), age: between(r, 14, 16) }),
    clauses: ['no shift underground longer than {hours} hours', '{insp} inspectors of mines, with power to close a pit on the day', 'no child under {age} below ground', 'a widow\u2019s pension paid by the owner for every death underground'],
    cost: (P) => P.insp * 2,
    pro: ['Every winter we read the names. This bill is how we read fewer.', 'A child under {age} below ground. Say aloud that you will vote to keep it.', 'The owner pays the widow. Owners who pay widows find ways to have fewer of them.'],
    con: ['{hours} hours, and the seams in {gain} that are already failing will close a year sooner.', '{insp} inspectors who can close a pit on the day. One bad inspector can starve a town.', 'The silver and gas companies in {lose} will have to pay for a law written about coal.'],
    ask: ['the hour limit phased in over three years', 'the inspectors chosen from men who have worked a seam', 'small pits under twenty men exempt'] },

  { k: 'fisheries', dom: 'the fisheries', words: ['Fisheries', 'Coastal Waters', 'Fleet Protection'], kind: ['Act', 'Conservation Act'],
    when: () => 0.8,
    pos: { econ: -5, lib: 0, def: 20, wel: 15 }, fx: { fish: 0.05 }, gov: {}, does: 'closes the spawning grounds and patrols the banks',
    gain: ['fish'], lose: ['ships'], orgsFor: ['teamsters'], orgsAgainst: ['under'],
    make: (r) => ({ months: between(r, 2, 5), miles: between(r, 12, 40), boats: between(r, 6, 20) }),
    clauses: ['the spawning grounds closed for {months} months a year', 'the Republic\u2019s waters reaching {miles} miles from the coast', '{boats} cutters to patrol them against foreign fleets', 'a loan for any fishing family to replace a boat lost at sea'],
    cost: (P) => P.boats * 12,
    pro: ['The catch in {gain} is half what it was. Close the grounds {months} months or there will be nothing to close.', '{miles} miles out is ours, and {boats} cutters to say so.', 'A loan for the boat when the sea takes one. The sea takes one every week.'],
    con: ['{months} months with no catch is {months} months with no wage for the families this is meant to help.', 'The patrols will meet a foreign fleet one night and we will have a war over herring.', 'The merchant lines in {lose} will be stopped and searched by our own cutters.'],
    ask: ['the closed months chosen by the fleets themselves', 'the cutters built in my state\u2019s yards', 'the loan doubled for widows'] },

  { k: 'police', dom: 'public order', words: ['Public Order', 'Riot', 'Constabulary'], kind: ['Act', 'Powers Act'],
    when: (W) => (W.unrest > 35 ? 3 : 0.4) + (W.mood < -25 ? 1.5 : 0),
    pos: { econ: 0, lib: -60, def: 30, wel: -10 }, fx: { town: 0.005 }, gov: { trust: -0.02 }, does: 'gives the sheriffs power to break up crowds',
    gain: ['banks'], lose: ['unions'], orgsFor: ['sheriffs', 'chamber'], orgsAgainst: ['liberties', 'teamsters'],
    make: (r, W) => ({ crowd: between(r, 12, 50), days: between(r, 3, 30), state: W.restless || 'the states in unrest' }),
    clauses: ['any crowd of more than {crowd} ordered to disperse on a sheriff\u2019s word', 'a man arrested held {days} days without a charge', 'a federal constabulary raised for the states in unrest, beginning with {state}', 'every arrest reported to a judge within the week'],
    cost: (P) => 120 + P.days * 3,
    pro: ['{state} has had a riot a week. Shopkeepers there sleep in their shops. They want order before they want speeches.', 'Every arrest goes before a judge within the week. That is more than they get now.', 'A crowd of {crowd} with torches is not a meeting. Ask anyone who has stood in front of one.'],
    con: ['{days} days without a charge. Read it twice. Then imagine it in the hands of whoever sits in that chair after us.', 'A crowd of {crowd}. That is a union meeting. That is a church picnic. That is this caucus.', 'You do not end the unrest in {state} by arresting it. You end it by asking why.'],
    ask: ['the holding limit cut to three days', 'the constabulary withdrawn after a year', 'union meetings and churches named as exempt'] },

  { k: 'press', dom: 'the press', words: ['Free Press', 'Printers\u2019 Liberty', 'Libel'], kind: ['Act', 'Reform Act'],
    when: () => 0.7,
    pos: { econ: 5, lib: 55, def: -10, wel: 5 }, fx: { print: 0.04 }, gov: { trust: 0.02 }, does: 'protects printers from seizure and libel suits',
    gain: ['banks', 'schools'], lose: [], orgsFor: ['liberties'], orgsAgainst: ['sheriffs'],
    make: (r) => ({ bond: between(r, 50, 500, 50) }),
    clauses: ['no press seized or closed except by a judge\u2019s order', 'truth a full defence against libel', 'no bond above {bond} guilders demanded of a printer', 'the stamp duty on newspapers abolished'],
    cost: (P) => 40,
    pro: ['Truth a defence against libel. It is shameful that it needs an act of Congress.', 'A printer in this Republic can be closed on a sheriff\u2019s word today. That is not a free country; it is a patient one.', 'Abolish the stamp and the penny paper comes back to every town.'],
    con: ['The papers already print what they like. This bill lets them print it without consequence.', 'Truth a defence: and who decides what is true, the printer?', 'Every one of us has been lied about in print. This makes it cheaper.'],
    ask: ['a right of reply written in', 'the stamp kept on the big dailies', 'a judge in every county, not just the capital'] },

  { k: 'pensions', dom: 'the aged', words: ['Old Age Pension', 'Veterans\u2019 Pension', 'Widows and Orphans'], kind: ['Act', 'Fund Act'],
    when: (W) => (W.treasury > 2500 ? 1.4 : 0.6),
    pos: { econ: -30, lib: 5, def: 10, wel: 70 }, fx: { town: 0.02 }, gov: { relief: 30 }, does: 'pays a pension to the old and the widowed',
    gain: ['unions', 'coal', 'fish'], lose: ['banks'], orgsFor: ['grange', 'teamsters'], orgsAgainst: ['chamber', 'under'],
    make: (r) => ({ age: between(r, 62, 70), sum: between(r, 6, 18) }),
    clauses: ['a pension of {sum} guilders a month to every citizen over {age}', 'the same to every widow of a man killed at work or in service', 'paid through the post office, not the counties', 'a contribution from every wage above the threshold'],
    cost: (P) => P.sum * 45,
    pro: ['A man works fifty years and ends them on the charity of his children. {sum} guilders a month ends that.', 'Paid through the post office, so no county clerk decides who deserves it.', 'The widows in {gain} have waited two Congresses for this. They will not wait for a third quietly.'],
    con: ['A pension at {age} is a debt every year until the end of the Republic. Nobody here will be in office to pay it.', 'A contribution from every wage: call it what it is, a tax on work.', 'We have not paid for the levees and we are promising pensions.'],
    ask: ['the age raised two years', 'the veterans paid first', 'the contribution waived for farm hands'] },

  { k: 'banking', dom: 'the banks', words: ['Banking', 'Currency', 'Savings Bank'], kind: ['Act', 'Reform Act', 'Regulation Act'],
    when: (W) => 0.8 + (W.mood < -20 ? 0.8 : 0),
    pos: { econ: -20, lib: 0, def: 0, wel: 25 }, fx: { _all: 0.004 }, gov: { trust: 0.04 }, does: 'guarantees deposits and inspects the banks',
    gain: ['grain', 'unions'], lose: ['banks'], orgsFor: ['grange'], orgsAgainst: ['under', 'chamber'],
    make: (r) => ({ guar: between(r, 100, 1000, 100), reserve: between(r, 10, 30) }),
    clauses: ['every deposit up to {guar} guilders guaranteed by the Republic', 'banks to hold {reserve} in the hundred of deposits in coin', 'examiners with power to close an unsound bank', 'a postal savings bank in every town without one'],
    cost: (P) => 90,
    pro: ['When the last bank failed in {gain}, a whole county lost its savings in an afternoon. {guar} guilders guaranteed means never again.', 'A postal savings bank in every town. The working man\u2019s money should not need a banker\u2019s permission.', 'Hold {reserve} in the hundred in coin. That is not radical; it is what a sound bank does anyway.'],
    con: ['Guarantee every deposit and you guarantee every reckless banker. The Republic will pay for their mistakes.', '{reserve} in the hundred in coin is money not lent to farmers and shops.', 'The banking houses of {lose} built this country\u2019s credit. This bill treats them as suspects.'],
    ask: ['the guarantee halved', 'country banks exempt from the reserve rule', 'the examiners from the states, not the capital'] },

  { k: 'franchise', dom: 'the franchise', words: ['Franchise', 'Ballot', 'Electoral Reform'], kind: ['Act', 'Reform Act'],
    when: () => 0.7,
    pos: { econ: 0, lib: 50, def: 0, wel: 15 }, fx: {}, gov: { trust: 0.03 }, does: 'widens the vote and makes the ballot secret',
    gain: ['unions'], lose: [], orgsFor: ['liberties'], orgsAgainst: ['sheriffs'],
    make: (r) => ({ age: between(r, 18, 21), fee: pick(r, ['the poll tax', 'the property test', 'the literacy test']) }),
    clauses: ['the vote at {age} for every citizen', '{fee} abolished in every state', 'a secret ballot printed by the Republic', 'polling places open fourteen hours'],
    cost: (P) => 60,
    pro: ['Abolish {fee}. A man who can be taxed and conscripted can vote.', 'A secret ballot: so the mill owner cannot stand by the box and watch.', 'There are counties where half the men are kept off the roll. Everyone here knows which.'],
    con: ['The states write their own rolls. That is the compact. This bill tears it up.', 'The vote at {age}. Boys who have never paid a tax choosing who spends it.', 'A good cause, written in a hurry, and it will be in the courts for a decade.'],
    ask: ['{fee} phased out, not abolished at once', 'the states left to print their own ballots', 'the age kept at twenty-one'] },

  { k: 'courts', dom: 'the courts', words: ['Judiciary', 'Circuit Courts', 'Court Reform'], kind: ['Act', 'Reorganization Act'],
    when: () => 0.7,
    pos: { econ: 5, lib: 10, def: 0, wel: 0 }, fx: { town: 0.01 }, gov: { trust: 0.01 }, does: 'adds judges and clears the docket',
    gain: [], lose: [], orgsFor: ['liberties'], orgsAgainst: [],
    make: (r) => ({ judges: between(r, 6, 30), circuits: between(r, 3, 9), months: between(r, 6, 18) }),
    clauses: ['{judges} new district judges', '{circuits} circuits, each with its own court of appeal', 'no case to wait more than {months} months for trial', 'the High Bench to sit in every circuit once a year'],
    cost: (P) => P.judges * 6,
    pro: ['There are men waiting two years for trial, innocent until proven so, in a cell. {judges} judges ends it.', 'Justice that arrives in {months} months is still justice. Justice in three years is a sentence of its own.', 'The High Bench out in the circuits once a year, where the people can see it.'],
    con: ['{judges} new judges, and whoever sits in the chair names every one of them.', 'This is a court-packing bill with a reform bill\u2019s coat on.', 'The circuits will be drawn in this building, and drawn for somebody.'],
    ask: ['the judges confirmed by the Senate one by one', 'a circuit seated in my state', 'the new seats filled half by each party'] },

  { k: 'health', dom: 'the public health', words: ['Public Health', 'Clean Water', 'Hospitals'], kind: ['Act', 'Grant Act'],
    when: (W) => 0.9 + (W.flood > 0.3 ? 1 : 0),
    pos: { econ: -15, lib: 0, def: 0, wel: 55 }, fx: { town: 0.012 }, gov: { relief: 10 }, does: 'builds hospitals and clean water for the towns',
    gain: ['flood', 'coal'], lose: [], orgsFor: ['grange', 'liberties'], orgsAgainst: ['chamber'],
    make: (r) => ({ hosp: between(r, 20, 90, 5), towns: between(r, 100, 400, 20) }),
    clauses: ['{hosp} county hospitals, each with a maternity ward', 'clean water and a sewer in {towns} towns over two thousand people', 'a Board of Health with power to close a well', 'a doctor\u2019s visit free to every child under five'],
    cost: (P) => P.hosp * 7 + P.towns,
    pro: ['There are counties in {gain} where the nearest maternity ward is fifty miles. {hosp} hospitals.', 'After every flood comes the fever. Clean water in {towns} towns is the cheapest medicine there is.', 'A doctor free for every child under five. Nobody in this room would let their own go without.'],
    con: ['A Board of Health that can close a well can close a farm.', '{hosp} hospitals and nobody has said where the doctors come from.', 'The counties built their hospitals with their own money. Now we pay for the ones that did not bother.'],
    ask: ['the first hospitals in the counties with none', 'the Board answerable to the states', 'the doctors trained at the state colleges'] },

  { k: 'timber', dom: 'the forests', words: ['Forest Reserve', 'Timber', 'Watershed'], kind: ['Act', 'Conservation Act'],
    when: () => 0.6,
    pos: { econ: -20, lib: 0, def: 0, wel: 20 }, fx: { farm: 0.01 }, gov: {}, does: 'reserves the forests and licenses the cutting',
    gain: ['flood'], lose: ['timber'], orgsFor: ['grange'], orgsAgainst: ['freight', 'chamber'],
    make: (r) => ({ acres: between(r, 1, 9), fee: between(r, 2, 8) }),
    clauses: ['{acres} million acres of forest reserved to the Republic', 'cutting licensed at {fee} coppers a tree', 'a ranger service to keep it', 'the watershed above every river town left standing'],
    cost: (P) => 70,
    pro: ['Strip the hills and the rivers come down in the spring. Ask {gain}.', '{acres} million acres kept for the grandchildren, and cut at a fair fee until then.', 'The ranger service is two hundred men. The forest is the size of a state.'],
    con: ['The mills in {lose} live on that timber. This bill licenses their living.', '{fee} coppers a tree is a tax on every house built in the Republic.', 'Rangers from the capital telling woodsmen where they may cut.'],
    ask: ['the licence fee waived for local mills', 'the reserve halved', 'the rangers hired locally'] },
];

// ------------------------------------------------------------------ drawing a bill
function fill(t, P) { return String(t).replace(/\{(\w+)\}/g, (_, k) => P[k] != null ? (Array.isArray(P[k]) ? P[k].join(' and ') : P[k]) : _); }
const listOf = (a) => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

export function draftBill(C, r, opt = {}) {
  const W = worldNow(C); W.realmName = REALMS[W.realm] || 'the Reach';
  const recent = new Set([(C.s.bill?.kind), ...(C.s.hopper || []).map((h) => h.kind), ...(C.s.statute || []).slice(0, 6).map((x) => x.kind)].filter(Boolean));
  const pool = KINDS.map((K) => ({ K, w: Math.max(0.05, K.when(W)) * (recent.has(K.k) ? 0.08 : 1) * (opt.kind && opt.kind !== K.k ? 0 : 1) * (C.s.plank && C.s.day - C.s.plank.d < 21 && C.s.plank.kinds?.includes(K.k) ? 3 : 1) + (opt.kind === K.k ? 100 : 0) }));   // the party's chosen business comes up more often for three weeks
  let t = r() * pool.reduce((a, b) => a + b.w, 0), K = pool[0].K;
  for (const p of pool) { t -= p.w; if (t <= 0) { K = p.K; break; } }
  const P = K.make(r, W);
  P.treasury = fmtF(W.treasury); P.realm ||= W.realmName;
  const gain = [...new Set(K.gain.flatMap((k) => statesOf(C, k)))].slice(0, 4), lose = [...new Set(K.lose.flatMap((k) => statesOf(C, k)))].filter((x) => !gain.includes(x)).slice(0, 4);
  P.gain = listOf(gain.slice(0, 2)) || 'the states'; P.lose = listOf(lose.slice(0, 2)) || 'the states that pay';
  // the sponsor: a member whose party and state want this bill
  const named = C.seed.people.filter((p) => p.kind === 'member' && p.name);
  const seats = (C.house?.seats || []).filter((x) => x.id == null && x.name).map((x) => ({ name: x.name, party: x.party, state: x.state, id: null }));
  const members = [...named.map((p) => Object.assign(Object.create(p), { _named: 0.3 })), ...seats];
  const fitP = (party) => { const F = { FED: { econ: 0.6, lib: 0, def: 0.4, wel: -0.4 }, COM: { econ: -0.5, lib: 0.4, def: -0.2, wel: 0.6 }, OWN: { econ: 0.2, lib: -0.4, def: 0.5, wel: 0.1 } }[party] || {}; return Object.entries(K.pos).reduce((a, [k, v]) => a + (F[k] || 0) * v, 0); };
  const scored = members.map((p) => ({ p, sc: (p._named || 0) + fitP(p.party) / 40 + (gain.includes(p.state) ? 1.5 : 0) - (lose.includes(p.state) ? 2 : 0) + r() * 1.4 }));
  scored.sort((a, b) => b.sc - a.sc);
  const sp = (scored[0] || { p: members[0] }).p, co = scored.find((x) => x.p.party !== sp.party && x.sc > 0.4)?.p;
  // the title: the way bills are really named, sometimes for the sponsor
  const word = pick(r, K.words), kind = pick(r, K.kind), last = (n) => String(n).split(' ').slice(-1)[0];
  const titles = [`${word} ${kind}`, `${pick(r, ['National', 'Federal', 'Interstate', 'Republic', 'General'])} ${word} ${kind}`];
  if (co) titles.push(`${last(sp.name)}\u2013${last(co.name)} ${word} ${kind}`);
  titles.push(`${last(sp.name)} ${word} ${kind}`);
  let title = pick(r, titles);
  const used = new Set([...(C.s.statute || []).map((x) => x.title), ...(C.s.hopper || []).map((x) => x.title), C.s.bill?.title]);
  for (let i = 2; used.has(title); i++) title = title.replace(/( \(No\. \d+\))?$/, ` (No. ${i})`);
  // provisions: the kind's own, and sometimes a rider for the sponsor's town or a sunset
  const clauses = K.clauses.map((c) => fill(c, P));
  if (r() < 0.45 && sp.town) clauses.push(`a first call on the money for ${sp.town} and the counties around it`);
  if (r() < 0.3) clauses.push(`the whole of it to lapse after ${between(r, 3, 8)} years unless renewed`);
  const cost = Math.round(K.cost(P)); P.cost = cost < 0 ? `${fmtF(-cost)} a year raised` : fmtF(cost);
  const pos = {}; for (const [k, v] of Object.entries(K.pos)) pos[k] = Math.round(clamp(v + (r() - 0.5) * 24, -95, 95));
  const why = fill(pick(r, [`${sp.name} of ${sp.state} has been pressing for it since the last session.`, `It came out of the ${K.dom} hearings, where witness after witness said the same thing.`, `${sp.state} asked for it by resolution of its own legislature.`, `The papers have been after it for a month, and ${last(sp.name)} saw the chance.`]), P);
  const b = {
    id: 900 + C.s.day * 7 + Math.floor(r() * 7), kind: K.k, title, domain: K.dom, sponsor: sp.name, sponsorId: sp.id, party: sp.party, state: sp.state, town: sp.town,
    cosponsor: co?.name, pos, clauses, cost, why, stakes: Math.abs(cost) > 700 || clauses.length > 5 ? 'landmark' : Math.abs(cost) < 120 ? 'minor' : 'contested',
    gain, lose, orgsFor: K.orgsFor, orgsAgainst: K.orgsAgainst, does: K.does,
    args: { pro: K.pro.map((x) => fill(x, P)), con: K.con.map((x) => fill(x, P)), ask: K.ask.map((x) => fill(x, P)) },
  };
  const F = fiscFor(K.k, r);
  if (F) { b.fisc = F; b.fiscFrom = Object.fromEntries(Object.keys(F).map((k) => [k, C.s.eco?.[k] ?? 0])); }
  const gov = { ...(K.gov || {}) }; if (F) for (const k of Object.keys(F)) delete gov[k];
  (C.s.billFx ||= {})[b.title] = { fx: K.fx, gov, does: K.does, fisc: F || null };
  // the living corpus: a title and sections never written before, tied to the law already made
  const t0 = b.title, fx0 = C.s.billFx[t0];
  try { enliven(C, b, r, opt); } catch (e) { console.warn('corpus', e); }
  if (fx0 && t0 !== b.title) { delete C.s.billFx[t0]; C.s.billFx[b.title] = fx0; }
  return b;
}

// a member's own case on a bill: from where they stand, their state, and what the bill does to it
export function caseFor(b, member, v, r, used) {
  const me = member?.p?.state || member?.state, A = b.args;
  if (!A) return null;
  // a line nobody at the table has used yet, if there is one
  const pick = (rr, a) => { const fresh = used ? a.filter((x) => !used.has(x)) : a; const t = (fresh.length ? fresh : a)[Math.floor(rr() * (fresh.length ? fresh : a).length)]; used?.add(t); return t; };
  if (v === 'doubt') return `I will vote for it. ${me && b.lose?.includes(me) ? `But ${me} pays for it, and I want that on the record. ` : 'But I want it on the record: '}${pick(r, A.con)} ${pick(r, [`Somebody at this table should answer that before the roll.`, `If we carry it, we carry that too.`, `Give me ${pick(r, A.ask)} and I will stop saying so.`])}`;
  const home = me && b.gain?.includes(me) ? 'gain' : me && b.lose?.includes(me) ? 'lose' : null;
  if (v === 'y') return (home === 'gain' ? `${me} needs this, and I will not go home and explain why I let it fail. ` : home === 'lose' ? `It costs ${me}, and I am voting for it anyway. ` : '') + pick(r, A.pro);
  if (v === 'n') return (home === 'lose' ? `${me} pays for this bill. ` : home === 'gain' ? `It would help ${me}; it is still wrong. ` : '') + pick(r, A.con);
  return `${pick(r, [A.pro, A.con].flat()).replace(/\.$/, '')}. ${home === 'lose' ? `And ${me} is on the wrong end of it.` : home === 'gain' ? `And ${me} would do well out of it.` : 'I can see both sides of that.'} I would come round for ${pick(r, A.ask)}.`;
}

// a bill from before the lawbook (an old save's hopper): the same kind of law, read from its title and domain, so the
// people arguing it still argue what it touches. Nothing is written back onto the bill.
const OLD = [[/bread|grain|ration|loaf/i, 'breadPrice'], [/levee|flood|river/i, 'levee'], [/works|employ|relief|road/i, 'works'], [/tariff|customs|industry/i, 'tariff'],
  [/revenue|tax|treasury|budget|appropriation/i, 'incomeTax'], [/army|defen|militia|war|frontier/i, 'army'], [/trade|commerce|treaty/i, 'treaty'], [/school|educat/i, 'schools'],
  [/rail/i, 'rail'], [/land|homestead|settle/i, 'landGrant'], [/mine|coal|seam/i, 'mines'], [/fish|fleet|coast/i, 'fisheries'], [/order|riot|police|constab/i, 'police'],
  [/press|print|libel|assembly/i, 'press'], [/pension|widow|aged|famil/i, 'pensions'], [/bank|currency|credit/i, 'banking'], [/franchise|ballot|elect|union/i, 'franchise'],
  [/court|judic|justice/i, 'courts'], [/health|hospital|water/i, 'health'], [/forest|timber/i, 'timber']];
const cache = new WeakMap();
export function argsOf(C, b) {
  if (!b) return null; if (b.args) return b;
  if (cache.has(b)) return cache.get(b);
  const text = (b.title || '') + ' ' + (b.domain || '');
  const k = (OLD.find(([re]) => re.test(text)) || [null, 'works'])[1], K = KINDS.find((x) => x.k === k);
  const gain = [...new Set(K.gain.flatMap((x) => statesOf(C, x)))].slice(0, 4), lose = [...new Set(K.lose.flatMap((x) => statesOf(C, x)))].filter((x) => !gain.includes(x)).slice(0, 4);
  if (b.state && !gain.includes(b.state)) gain.unshift(b.state);
  const P = { gain: listOf(gain.slice(0, 2)) || 'the states', lose: listOf(lose.slice(0, 2)) || 'the states that pay', cost: b.cost ? fmtF(b.cost) : 'the money', treasury: fmtF(C.s.money?.treasury ?? 0), realm: REALMS[worldNow(C).realm] || 'the Reach' };
  const ok = (t) => !/\{\w+\}/.test(t);
  const lines = (a) => a.map((t) => fill(t, P)).filter(ok);
  const first = (b.clauses || [])[0];
  const view = Object.assign(Object.create(b), { gain, lose, does: K.does, orgsFor: K.orgsFor || [], orgsAgainst: K.orgsAgainst || [], fx: K.fx || {}, args: {
    pro: [...lines(K.pro), ...(first ? [`Read the first section: ${first}. That alone is worth the vote.`] : [])].slice(0, 4),
    con: [...lines(K.con), ...(first ? [`${first[0].toUpperCase() + first.slice(1)}. Somebody pays for that, and it is not the sponsor.`] : [])].slice(0, 4),
    ask: [...lines(K.ask), ...(b.town ? [`the first call on the money moved from ${b.town} to my own counties`] : [])],
  } });
  cache.set(b, view); return view;
}
