// The six realms beyond the border are peoples of their own. This is about the people, not their governments
// (relations, talks and treaties live in diplomacy.js): how they look and dress, what they are called, how they greet
// a guest and take their leave, the custom a host is expected to know, and how they talk about home.
// The envoys named in the save keep their names and their faces; they wear their own country's dress. Everyone the
// world makes new from abroad is made from here.
import { rng, clamp } from '../util.js';

export const CAPITAL = { reach: 'Vara', marches: 'Holt', horn: 'Sefet', pale: 'Winterkirk', rift: 'Lowbridge', isles: 'Culm' };
export const NAME = { reach: 'the Reach', marches: 'the Free Marches', horn: 'the Horn League', pale: 'the Pale', rift: 'the Rift', isles: 'the Salt Isles' };
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

// body: skin, hair and eye colours, height over the common run, build range, how often the men are bearded, hair styles
// dress: coat, shirt, men's cut (see rig.unpackLook: 0 open, 1 tie, 2 three-piece, 4 waistcoat, 6 jumper), women's
// (0 blouse and skirt, 1 skirt suit, 2 trouser suit), trousers, the hat (rig: 2 fur, 3 felt, 4 knitted, 5 flat round,
// 6 flat-crowned black), its colours, and the sash, arm band, chain and pendant
export const PEOPLES = {
  reach: {
    folk: 'Reachfolk', one: ['a Reachman', 'a Reachwoman'], adj: 'Reachish',
    body: { skin: [0xf0cdb4, 0xe8bfa0, 0xe2b694, 0xdcae8c, 0xecc4a8], hair: [0xc9a66b, 0xa88a5c, 0x8c4a24, 0x5b3d26, 0xd8c08a, 0x6e5034], eye: [0x6e7a80, 0x3d5a7a, 0x5a6a5a, 0x4a5a6a], tall: 0.05, build: [1.02, 1.22], beard: 0.65, styleM: [0, 1, 2, 4, 4], styleF: [4, 4, 2, 6] },
    dress: { suit: [0x4a1c1c, 0x3b1a14, 0x52261e, 0x2e1a16], shirt: [0xefe8da, 0xe6dfcf], wearM: [2, 2, 1], wearF: [1, 2], hat: 2, hatC: [0x2b2118, 0x1c1612, 0x3a2c20, 0x4a4440], armband: 0x0e0e10, tie: 0x1a1414 },
    names: { m: ['Joost', 'Sjoerd', 'Tjeerd', 'Wietse', 'Hessel', 'Jelle', 'Douwe', 'Folkert', 'Gerben', 'Rintje', 'Anton'], f: ['Sanne', 'Wietske', 'Froukje', 'Hiske', 'Jeltje', 'Aukje', 'Tjitske', 'Sjoukje', 'Baukje', 'Brigid'], last: ['van Raalte', 'Hiddema', 'Bosma', 'Kuipers', 'Dijkman', 'Wiersma', 'Hoekstra', 'Terpstra', 'Algra', 'Hettema', 'Zijlstra', 'Faber'] },
    hi: (A) => `Steady, ${A}.`, open: (A) => `You have my time, ${A}. Use it.`, bye: 'Hold the line.',
    meet: {
      act: 'They take off their right glove and lay it on the table between you, palm up',
      they: (A) => `Steady, ${A}.`,
      right: ['Lay your own glove beside it.', 'They nod once, and leave both gloves where they lie.'],
      plain: ['Say good evening, and leave the glove where it is.', 'They wait a moment for something that does not come, then pick the glove up again.'],
      wrong: ['Hand the glove back to them.', 'They take it slowly. \u201cIn Vara that is a challenge. I will take it that you did not know.\u201d'],
      match: /\bglove\b|beside|lay (mine|my own)/i, miss: /hand (it|the glove) back|return the glove/i,
      lesson: 'a glove laid down palm up means \u201cI come unarmed\u201d. Lay yours beside it; never hand it back, which is a challenge.',
    },
    word: { w: 'the Border Roll', g: 'the names of their dead on the northern border, read aloud in every kerk on the first night of winter' },
    self: (A) => `Grain to the edge of the sky, ${A}, and a farm town every morning's walk, each with its kerk. We are slow, devout and exact: a promise made to the Synod is kept for a generation. The border to the north takes a son from every village, and we count them by name. That is the band on my arm. We go hungry in a bad year, and we do not forget who fed us in one.`,
    custom: (A) => `A guest lays down a glove, palm up: I come unarmed. The host lays theirs beside it. Hand the glove back and you have made a challenge, ${A}, and in the old days somebody would have had to answer it.`,
    manner: 'Slow, devout and exact: few words, each meant. You speak of duty, the harvest, the kerk and the dead on the northern border; never of money first. You are proud and you take a slight to your country personally.',
    about: 'Tall, broad, devout people from the farm towns of the eastern grain plains. They wear oxblood coats and tall fur caps, and a black band on the left arm for their dead on the northern border, whom they count by name.',
    gift: 'a smoked fish in birch bark and a loaf of black bread', council: 'the Synod of Elders', faith: 'the kerk, whose synod names the Elders',
  },
  marches: {
    folk: 'Marchers', one: ['a Marcher', 'a Marcher'], adj: 'Marcher',
    body: { skin: [0xd9a882, 0xc8946c, 0xe0b48e, 0xbb845c, 0xd29c74], hair: [0x1a1410, 0x2b1d14, 0x3a2a20, 0x5b3d26], eye: [0x4a3a2a, 0x2a1a10, 0x5a4a2a, 0x5a6a3a], tall: -0.02, build: [1.02, 1.2], beard: 0.45, styleM: [0, 1, 2, 3], styleF: [4, 6, 2, 0] },
    dress: { suit: [0x5a4a2e, 0x4a5030, 0x6b5a3a, 0x3e3a28], shirt: [0xf2ead8, 0xe8dcc4, 0xdcd2bc], wearM: [4, 4, 0], wearF: [0, 0, 1], trou: [0x3a3226, 0x2e2a22], hat: 3, hatC: [0x4a3828, 0x3a2c20, 0x2e2620, 0x5a4632], hatBand: [0x2a2018, 0x3a2a1a, 0x5a1a14], tie: 0x7a2a20 },
    names: { m: ['Matteo', 'Paolo', 'Lorenzo', 'Alessio', 'Marco', 'Davide', 'Stefano', 'Enzo', 'Bruno', 'Pietro'], f: ['Elena', 'Chiara', 'Giulia', 'Francesca', 'Lucia', 'Marta', 'Serena', 'Paola', 'Ilaria', 'Rosa'], last: ['Bassi', 'Ferri', 'Lodi', 'Venturi', 'Galli', 'Moretti', 'Rinaldi', 'Barbieri', 'Fontana', 'Colombo', 'Sala', 'Greco'] },
    hi: (A) => `Good earth, ${A}.`, open: (A) => `Sit, if you have a minute, ${A}. Nothing good was ever settled standing up.`, bye: 'Mind your stones.',
    meet: {
      act: 'They hold out a heel of bread with a pinch of salt on it',
      they: (A) => `Good earth to you, ${A}.`,
      right: ['Take the bread, and eat a mouthful of it.', 'They watch you eat it, and something in their shoulders settles. \u201cNow we can talk.\u201d'],
      plain: ['Thank them, and say good evening.', 'They keep holding the bread out until you take it. Nobody in the Marches leaves bread in the air.'],
      wrong: ['Thank them, and set it aside for later.', '\u201cBread set aside is a guest who means to leave hungry,\u201d they say, lightly enough. They do not laugh.'],
      match: /\b(eat|taste|take) (the |some |a )?(bread|mouthful|bite)/i, miss: /(later|aside|keep it)/i,
      lesson: 'a guest is met with bread and salt. Take it and eat a mouthful there and then; bread set aside means you will not stay.',
    },
    word: { w: 'the stones', g: 'the boundary stones between fields, and between countries; every Marcher family knows who moved which one, and when' },
    self: (A) => `Valleys and hill pastures, ${A}, and a free bridge over every river. Every canton keeps its own militia, its own customs and its own opinion, and we are proud of all three. We are herders and cheesemakers, slow to anger and slower to forget. My grandfather could walk you along our canton's border and tell you who moved each stone and in what year, and he was usually right.`,
    custom: (A) => `Bread and salt at the door, ${A}. You take it and you eat it, there and then. Bread set aside is a guest who means to leave hungry, and we would know what that means.`,
    manner: 'Warm, unhurried, cautious and legalistic. You talk in seasons, pastures and the rights of your canton; you refer everything to the cantons, you cannot abide a bigger neighbour telling you what to do, and you remember every old grievance about where a border runs. You are generous and you expect generosity back.',
    about: 'Herders and smallholders from the hill cantons, where every valley keeps its own militia and its own opinion. Sturdy, dark-haired, slow to anger and slower to forget. They wear brown and olive homespun under wide felt hats.',
    gift: 'a round of hard cheese and a bottle from the hill vineyards', council: 'the Diet at the Free Bridge', faith: 'the harvest saints of the hill chapels',
  },
  horn: {
    folk: 'Leaguers', one: ['a Leaguer', 'a Leaguer'], adj: 'Hornish',
    body: { skin: [0xd29c74, 0xbb845c, 0x9c6644, 0x7a4d32, 0x583624, 0xc8946c, 0xe2b694], hair: [0x1a1410, 0x2b1d14, 0x0f0c0a, 0x3a2a20], eye: [0x2a1a10, 0x3a2a1a, 0x4a3a2a, 0x5a4a2a], tall: 0, build: [0.92, 1.16], beard: 0.55, styleM: [0, 1, 2, 3], styleF: [4, 2, 6, 1] },
    dress: { suit: [0x1f4f55, 0x1a3f4a, 0x24555a, 0x163a40], shirt: [0xf4efe3, 0xece4d0], wearM: [0, 0, 2], wearF: [1, 2], hat: 5, hatC: [0x6a1a22, 0x5a1620, 0x1a1a1e], hatBand: [0xb08d40], chain: 1, sash: null, tie: 0x7a1a22 },
    names: { m: ['Karim', 'Samir', 'Tariq', 'Nabil', 'Rami', 'Fadi', 'Ziad', 'Hadi', 'Omar', 'Selim'], f: ['Yasmin', 'Leyla', 'Nadia', 'Rania', 'Hala', 'Dima', 'Lina', 'Samira', 'Maha', 'Zeina'], last: ['Mansour', 'Darwish', 'Haddad', 'Khoury', 'Nassar', 'Saleh', 'Aziz', 'Barakat', 'Sabbagh', 'Tannous', 'Shami', 'Nasser'] },
    hi: (A) => `One and one, ${A}.`, open: (A) => `So, ${A}: what can we do for each other today?`, bye: 'We are square.',
    meet: {
      act: 'They press a small wrapped gift into your hand: a tin of Sefet coffee',
      they: (A) => `One and one, ${A}.`,
      right: ['Give something back at once: the pen from your pocket.', '\u201cAnd one,\u201d they say, delighted, turning the pen over. \u201cNow we are square, and we can begin.\u201d'],
      plain: ['Thank them warmly.', 'They smile, and you can see them note it down somewhere behind the eyes: one owed.'],
      wrong: ['Refuse it politely.', 'A gift refused is a trade refused. They put the tin away without a word, and the smile stays on a little too long.'],
      match: /\b(give|offer|hand)\b.*\b(back|in return|pen|something)\b|\band one\b/i, miss: /\b(refuse|decline|cannot accept|can\u2019t accept|no thank)/i,
      lesson: 'a gift must be answered the same day, with anything at all. Thanks alone leaves you owing; refusing it refuses the trade.',
    },
    word: { w: 'the tally', g: 'what each house owes every other, kept in the head and never written down; a debt is a bond, and a bond is a friendship' },
    self: (A) => `Salt, heat, and the best harbour anyone has seen, ${A}. The League is eleven harbours and their trading houses, which agreed to stop sinking each other's ships. We come in every colour because every port in the world has married into us. Everything has a price. That is not cynicism: it means everything can be settled.`,
    custom: (A) => `A gift, and a gift back, the same day: one and one. Anything will do, a pen, a flower from your coat. Thank me and do not give, ${A}, and you owe me. Refuse, and you have refused to trade, which at home is the same as refusing to know someone.`,
    manner: 'Quick, warm, commercial and personal: a deal is made over one table and unmade over the next. You talk in prices, shares and percentages, you enjoy a bargain for its own sake, and you keep an exact tally of favours given and owed. Nothing offends you more than a debt ignored.',
    about: 'Merchants of the Horn coast and every port it trades with, so they come in every colour, under one law: the tally. They wear deep sea-green coats, a flat red cap on a gilt band, and the chain of their trading house across the shoulders.',
    gift: 'a tin of coffee from the Sefet roasters', council: 'the Council of Consuls', faith: 'whatever the port believes; the League keeps a chapel for every creed on its quays',
  },
  pale: {
    folk: 'Paleborn', one: ['a Paleman', 'a Palewoman'], adj: 'Pale',
    body: { skin: [0xf4dccb, 0xf0d4c0, 0xead0bc, 0xf2d8c6], hair: [0xe6d6ae, 0xd8c8a0, 0xc8b890, 0xb8b0a0, 0xe8e0d0], eye: [0x8a9aa8, 0x7a8e9e, 0x9aa8b0, 0x6e8090], tall: 0.07, build: [0.86, 1.0], beard: 0.12, styleM: [0, 1, 2], styleF: [4, 2, 2] },
    dress: { suit: [0xb8bcc0, 0xc8cac8, 0x9a9ea4, 0xd6d6d0], shirt: [0xf4f4f0, 0xe8eef6], wearM: [1, 2], wearF: [1, 2], sash: [0x5a7aa0, 0x6a8ab0], tie: 0x3a4a5a, hat: 0 },
    names: { m: ['Aarne', 'Kaarlo', 'Juhani', 'Mikko', 'Toivo', 'Eino', 'Veikko', 'Ilmari', 'Lauri', 'Paavo'], f: ['Aino', 'Liisa', 'Kaarina', 'Helmi', 'Saara', 'Elina', 'Tuuli', 'Ilona', 'Kirsti', 'Ebba'], last: ['Virta', 'Laakso', 'Kallio', 'Salo', 'Lehto', 'Niemi', 'Koski', 'Rinne', 'Harju', 'Vaara', 'Lindqvist', 'Aalto'] },
    hi: () => 'I am here.', open: (A) => `${A}.`, bye: 'We will remember this.',
    meet: {
      act: 'They stand perfectly still, hands at their sides, and say nothing at all',
      they: () => '\u2026',
      right: ['Speak first, plainly: say who you are and that they are welcome.', '\u201cI am here,\u201d they say. That is the whole of the greeting, and it is warm, by their lights.'],
      plain: ['Offer your hand.', 'They look at your hand, kindly, until you take it back. Then: \u201cI am here.\u201d'],
      wrong: ['Wait for them to speak.', 'You wait. They wait. The clock is the only thing in the room that talks. In the end you speak, and something behind their eyes has closed.'],
      match: /\b(welcome|i am|my name|good (evening|morning|afternoon))\b/i, miss: /^\s*(\.\.\.|\u2026|wait)\s*$/i,
      lesson: 'the Paleborn never speak first and shake no hands. The host speaks, plainly; they answer \u201cI am here\u201d.',
    },
    word: { w: 'the long winter', g: 'seven months of snow; they measure patience in winters, and a person who cannot wait one out is not trusted with anything' },
    self: (A) => `Snow seven months of the year, ${A}, and iron under it. We are very good at waiting. People take our quiet for coldness. It is listening. When we say we will remember something we mean it exactly: an insult is filed, and so is a favour.`,
    custom: (A) => `We do not speak first, ${A}, and we do not take hands. The host speaks; we answer. If you wait for us, we will wait too, and it will be a very long afternoon.`,
    manner: 'Cold, formal, exact and unhurried; you file every insult and every favour. Short sentences, long silences. You never speak first, never exaggerate, and you mean precisely what you say. You do not shake hands.',
    about: 'Tall, fair, spare people from the snow and iron country of the north, where the winter lasts seven months and patience is the first virtue. They wear pale grey coats and a blue sash, shake no hands, and never speak first.',
    gift: 'a white candle made to burn one whole winter night', council: 'the Directorate', faith: 'the hearth-keeping of the long winter',
  },
  rift: {
    folk: 'Riftfolk', one: ['a Riftman', 'a Riftwoman'], adj: 'Riftish', touchy: 2,
    body: { skin: [0xe8c0a2, 0xe2b694, 0xd29c74, 0xecc9b0, 0xdcae8c], hair: [0x1a1410, 0x3a2a20, 0x7a3b1e, 0x2b1d14, 0x5b3d26], eye: [0x5a6a3a, 0x6e7a80, 0x6a5a3a, 0x4a3a2a], tall: 0, build: [0.88, 1.04], beard: 0.75, styleM: [0, 1, 2], styleF: [2, 2, 4] },
    dress: { suit: [0x121214, 0x18181c, 0x1c1a1a], shirt: [0xf6f6f2, 0xeeeeea], wearM: [0, 0], wearF: [1, 0], hat: 6, hatC: [0x121214], hatBand: [0x121214, 0x2a2a2a], pendant: 0xb8bcc4, tie: 0x121214 },
    names: { m: ['Eirik', 'Torvald', 'Halvard', 'Sverre', 'Leif', 'Ragnar', 'Arne', 'Gunnar', 'Sindre', 'Vidar'], f: ['Sigrid', 'Ingrid', 'Solveig', 'Astrid', 'Ragnhild', 'Gudrun', 'Liv', 'Torunn', 'Signe', 'Ylva'], last: ['Halvorsen', 'Solberg', 'Dahl', 'Berge', 'Lund', 'Haugen', 'Strand', 'Moen', 'Brekke', 'Aasen', 'Nystr\u00f6m', 'Lindahl'] },
    hi: (A) => `Open hands, ${A}.`, open: (A) => `Say what you came to say, ${A}. Plainly.`, bye: 'Mind the water.',
    meet: {
      act: 'They hold up both hands, palms out, then turn them over: nothing in them',
      they: (A) => `Open hands, ${A}.`,
      right: ['Show your hands the same way, and give your name and your town.', '\u201cGood,\u201d they say, and the hands go back in their pockets. \u201cNow I can see you.\u201d'],
      plain: ['Say good evening.', 'They keep their hands up a moment longer, watching yours, then let them fall. Not quite satisfied.'],
      wrong: ['Make them a short speech of welcome.', 'They hear you out without moving. \u201cWhere I come from, a man who talks first with his hands out of sight is selling something.\u201d'],
      match: /\b(hands?|palms?)\b/i, miss: /\b(welcome to|on behalf of|honou?red to|it is (an|my) honou?r)\b/i,
      lesson: 'the Riftfolk greet with open hands, palms out and then the backs: nothing in them. Show yours the same way and give your name and your town, plainly. A speech of welcome sounds to them like a sales pitch.',
    },
    word: { w: 'the keeping', g: 'the river and who keeps it: the ferry-wardens and the dam-keepers, who settle most things before the Council of Reeves ever sits' },
    self: (A) => `River towns, ${A}, strung down the water like beads, and every one with its weir. Whoever keeps the river keeps the vote: that is the oldest law we have. We are plain people. We believe what we can see from the bank, and we have been lied to by enough neighbours to look twice at what we can't.`,
    custom: (A) => `Open hands, ${A}: the palms, then the backs. Nothing in them. Then your name and your town. A stranger who starts with a speech has his hands somewhere we cannot see.`,
    manner: 'Plain, suspicious and practical. You believe what you can see from the bank. Short, flat sentences; you distrust speeches, flattery and promises, and you ask what a thing costs and who keeps it. You talk about the river, the weirs, floods and ferries.',
    about: 'Plain, wary people from the river towns, where whoever keeps the river keeps the vote. Black coats, white shirts open at the throat, flat black hats, and a silver toll-token on a cord at the neck.',
    gift: 'a jar of smoked eel from the weir at Lowbridge', council: 'the Council of Reeves', faith: 'whatever their grandmothers kept, and not much talk about it',
  },
  isles: {
    folk: 'Islanders', one: ['an Islander', 'an Islander'], adj: 'Island',
    body: { skin: [0xf0cdb4, 0xe8bfa0, 0xdcae8c, 0xd29c74, 0xecc9b0], hair: [0x8c3a1a, 0x7a3b1e, 0x2b1d14, 0x5b3d26, 0xb05a2a, 0x1a1410], eye: [0x3d5a7a, 0x5a6a3a, 0x6e7a80, 0x4a6a7a], tall: 0, build: [0.96, 1.16], beard: 0.55, styleM: [0, 1, 2, 4], styleF: [4, 6, 4, 2] },
    dress: { suit: [0x2a3346, 0x22283a, 0xd8ccb0, 0x4a4e56], shirt: [0xf2f2ee, 0xe8eef6], wearM: [6, 6, 0], wearF: [0, 2], trou: [0x1d2330, 0x23262b], hat: 4, hatC: [0x2a3346, 0x3a3a3c, 0x7a2420, 0xd8ccb0, 0x2e4a3a], tie: 0x2a3346 },
    names: { m: ['Ruairi', 'Eoin', 'Cathal', 'Fergus', 'Lachlan', 'Callum', 'Donal', 'Padraig', 'Torcuil', 'Seumas'], f: ['Niamh', 'Siobhan', 'Aoife', 'Mairead', 'Eilidh', 'Catriona', 'Orla', 'Roisin', 'Morag', 'Ailsa'], last: ['Mackay', 'MacLeod', 'Quinlan', 'Gallagher', 'Doherty', 'MacNeil', 'Morrison', 'Campbell', 'Sweeney', 'Buchanan', 'Macrae', 'Moran'] },
    hi: (A) => `Fair wind, ${A}.`, open: (A) => `What is the weather in here today, ${A}?`, bye: 'Keep her head up.',
    meet: {
      act: 'They grip your hand hard and hold your eye',
      they: (A) => `Fair wind, ${A}.`,
      right: ['Grip back, hold their eye, and answer: \u201cAnd a following sea.\u201d', 'They laugh out loud. \u201cYou have met sailors.\u201d'],
      plain: ['Shake hands, and say good evening.', '\u201cGood evening,\u201d they say, and let go. Landsmen.'],
      wrong: ['Look away first.', 'Their grip loosens. On the Isles the one who looks away first is the one with something to hide.'],
      match: /following sea/i, miss: /look away|look down/i,
      lesson: 'Islanders grip hard and hold your eye. Answer \u201cfair wind\u201d with \u201cand a following sea\u201d, and never look away first.',
    },
    word: { w: 'the lanes', g: 'the sea lanes between the islands and the mainland; the whole of island life runs along them, and so does their temper' },
    self: (A) => `Green water and too many cousins, ${A}. We fish, we sail, we carry other people's coffee for a living and drink our own spirit. Leave the lanes open and your navy somewhere else and you will never have better friends.`,
    custom: (A) => `A hard grip and a straight look: fair wind. You answer, and a following sea. Look away first, ${A}, and every islander in the room decides you have something in your pockets you should not have.`,
    manner: 'Warm, proud and stubborn: you will drink with anyone and still refuse them. Blunt, salty, quick to laugh. You talk in tides, weather and ships, you distrust anyone who will not look you in the eye, and you want the sea lanes open and the navies elsewhere.',
    about: 'Sailors and fishers from green water and too many cousins: weathered, red-haired as often as not, in navy knit jumpers and wool caps. They grip your hand hard and hold your eye.',
    gift: 'a bottle of island spirit and a jar of smoked mussels', council: 'the Moot', faith: 'the chapels on the headlands, one for every lost boat',
  },
};

export const peopleOf = (k) => PEOPLES[k] || null;

// which realm a person belongs to: their own mark, their capital, or the mission they came with
export function realmOf(p) {
  if (!p) return null;
  if (p.realm && PEOPLES[p.realm]) return p.realm;
  for (const [k, c] of Object.entries(CAPITAL)) if (p.state === c) return k;
  const m = /mission from (the [A-Z][\w ]+)/.exec(p.bg || '');
  if (m) for (const [k, n] of Object.entries(NAME)) if (m[1].toLowerCase() === n.toLowerCase()) return k;
  return null;
}

// a first name's sex, where it can be told, for people the save names but gives no face
export function femOf(name, k) {
  const f = String(name || '').split(' ')[0];
  for (const P of k && PEOPLES[k] ? [PEOPLES[k]] : Object.values(PEOPLES)) { if (P.names.f.includes(f)) return true; if (P.names.m.includes(f)) return false; }
  return /a$|ie$|ja$|e$/.test(f) && !/^(Joost|Jelle|Douwe|Hessel|Wietse|Lauri)$/.test(f) ? true : null;
}

// a new name from a people's own stock; r is an rng
// JAP-96: the foreign-nations engine may supply names from each nation's own distinct stock (set at start-up)
export const nameSource = { fn: null };
export function nameFor(k, r, fem) {
  if (nameSource.fn) { try { const n = nameSource.fn(k, r, fem); if (n?.name) return n; } catch (e) { /* fall back to the people's own stock */ } }
  const P = PEOPLES[k]; if (!P) return { name: 'An envoy', fem: false };
  const f = fem ?? r() < 0.5, F = f ? P.names.f : P.names.m;
  return { name: `${F[Math.floor(r() * F.length)]} ${P.names.last[Math.floor(r() * P.names.last.length)]}`, fem: f };
}

const pick = (r, a) => (Array.isArray(a) ? a[Math.floor(r() * a.length)] : a);
// the people's dress over any body (the save's faces are kept)
function dress(k, L, r) {
  const D = PEOPLES[k].dress, fem = !!L[6];
  L[1] = pick(r, D.suit); L[2] = pick(r, D.shirt);
  if (fem) L[19] = pick(r, D.wearF); else { L[11] = pick(r, D.wearM); if (L[19] == null) L[19] = 0; }
  L[20] = D.trou ? pick(r, D.trou) : null; if (L[21] == null) L[21] = 0;
  L[22] = D.hat || 0; L[23] = D.hatBand ? pick(r, D.hatBand) : null; L[24] = D.hatC ? pick(r, D.hatC) : null;
  L[25] = D.sash ? pick(r, D.sash) : null; L[26] = D.armband ?? null; L[27] = D.chain || 0; L[28] = D.pendant ?? null;
  return L;
}
export function dressFor(k, look, seed = 1) {
  if (!PEOPLES[k] || !Array.isArray(look)) return look;
  const L = look.slice(); for (let i = L.length; i < 19; i++) L[i] = [0xc8a07a, 0x23262b, 0xe8e8e2, 0x3a2a20, 1.76, 1, 0, 1, 0, 0x4a3a2a, 0, 1, 1, 1, 1, 1, 1, 1, 0.4][i];
  return dress(k, L, rng('dress:' + k + ':' + seed));
}
// a whole person of that people, body and dress
export function lookFor(k, seed, o = {}) {
  const P = PEOPLES[k]; if (!P) return null;
  const r = rng('people:' + k + ':' + seed), B = P.body, fem = o.fem ?? r() < 0.45;
  const L = [pick(r, B.skin), 0, 0, pick(r, B.hair), clamp((fem ? 1.58 + r() * 0.16 : 1.68 + r() * 0.2) + B.tall, 1.5, 2.0), B.build[0] + r() * (B.build[1] - B.build[0]), fem ? 1 : 0,
    pick(r, fem ? B.styleF : B.styleM), r() < 0.12 ? 1 : 0, pick(r, B.eye), !fem && r() < B.beard ? 1 : 0, fem ? 3 : 1,
    0.94 + r() * 0.12, 0.92 + r() * 0.14, 0.95 + r() * 0.1, 0.92 + r() * 0.16, 0.92 + r() * 0.16, 0.95 + r() * 0.1, 0.2 + r() * 0.6];
  return dress(k, L, r);
}

// ------------------------------------------------------------------ greeting and leave-taking
export const hello = (k, A) => PEOPLES[k]?.hi(A) || `Good day, ${A}.`;
export const opener = (k, A) => PEOPLES[k]?.open(A) || '';
export const bye = (k) => PEOPLES[k]?.bye || 'Good day.';

// The custom, met in person: once a week with each of them, the first thing that happens is their greeting, and the
// host is expected to know the answer. Done right, the person (and, for an envoy, their country, once a week) warms a
// little; done wrong, it cools, and the Rift remembers twice as long. Either way you learn the custom.
export async function meet(G, n, o = {}) {
  const k = n.realm, P = PEOPLES[k]; if (!P || !G.ui?.say) return null;
  const s = G.career.s, key = n.p?.name || n.name, CU = (s.customs ||= {}), was = CU[key];
  if (was && s.day - was.day < 7) return null;
  const A = G.address || 'sir', M = P.meet, r = rng('meet:' + key + ':' + s.day);
  // the plain answer is a good morning, afternoon or evening, by the clock
  const hr = ((G.clock?.minute ?? 1080) % 1440) / 60, tod = hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening';
  const TD = (t) => String(t).replace(/\b([Gg])ood evening\b/g, (m0, g) => g + 'ood ' + tod);
  const opts = [['right', TD(M.right[0])], ['plain', TD(M.plain[0])], ['wrong', TD(M.wrong[0])]];
  for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
  const say = o.speak || ((t) => t);
  const res = await G.ui.say({ name: o.name || key, role: o.role, line: say(`(${M.act}.) ${M.they(A)}`), choices: opts.map(([, t]) => ({ t })), ask: 'Or answer in your own words\u2026' });
  let how = 'plain';
  if (typeof res === 'number') how = opts[res]?.[0] || 'plain';
  else if (res && typeof res.text === 'string') how = M.match.test(res.text) ? 'right' : M.miss?.test(res.text) ? 'wrong' : 'plain';
  CU[key] = { day: s.day, how };
  const known = (s.protocol ||= {}); known[k] = Math.max(known[k] || 0, how === 'right' ? 2 : 1);
  let d = how === 'right' ? 1 : how === 'wrong' ? -(P.touchy || 1) : 0;
  const at = (s.protocolAt ||= {});
  if (d > 0 && at[k] != null && s.day - at[k] < 7) d = 0;   // the country warms once a week at most, however many of them you greet
  if (d && n.role === 'envoy' && s.realms && s.realms[k] != null) { s.realms[k] = clamp(s.realms[k] + d, -100, 100); if (d > 0) at[k] = s.day; }
  if (n.id != null && how !== 'plain') try { G.career.bumpRel?.(n.id, how === 'right' ? 4 : -4 * (P.touchy || 1)); } catch (e) { }
  if (how !== 'right') G.ui.toast?.(`Protocol, ${NAME[k]}: ${M.lesson}`, 'gold');
  return TD(M[how][1]);
}

// ------------------------------------------------------------------ what they will talk about
export function topics(G, n, T, A) {
  const k = n.realm, P = PEOPLES[k]; if (!P) return;
  const home = NAME[k];
  T('people', `Tell me about ${home}.`, P.self(A));
  T('custom', 'How do your people greet a guest?', P.custom(A));
  T('word', `${/[^s]s$/.test(P.word.w) ? 'What are' : 'What is'} ${P.word.w}?`, `${cap(P.word.g)}.`);
  T('council', 'Who governs at home?', `${cap(P.council)}, ${A}. ${k === 'pale' ? 'The marshals and the heads of the iron cartels, with the Marshal-Regent in the chair. There is a congress of the provinces too. It meets when the Directorate is in a good mood.' : k === 'horn' ? 'A consul from each of the eleven harbours, elected by its guilds. The Consul-General speaks for the League, but cannot bind a harbour that disagrees, and one usually does.' : k === 'rift' ? 'At the Reeves\u2019 table by the weir. But the ferry-wardens and the dam-keepers settle most things before it sits: whoever keeps the river keeps the vote.' : k === 'isles' ? 'The clan heads, at the Moot Stone above the harbour, with a Lord Speaker chosen at midsummer. Law is whatever the Moot remembers and the fleet can enforce.' : k === 'marches' ? 'A Landammann presides for a year, and then it is the next canton\u2019s turn. Everything is referred to the cantons. Everything.' : 'The Elders sit for life, and choose a Stadtholder for nine years. The town assemblies may refuse money, but not war.'}`);
  if (n.visit) T('why', 'What brings you here?', n.visit.why2 || cap(n.visit.why) + '.');
}

// for the live voice: who they are, as a people
export function persona(k, n) {
  const P = PEOPLES[k]; if (!P) return '';
  const fem = !!(n?.look?.[6] ?? n?.p?.look?.[6]);
  return `Your people: you are ${P.one[fem ? 1 : 0]} of ${NAME[k]} (capital ${CAPITAL[k]}), a foreigner here, ${n?.role === 'envoy' ? 'serving in your country\u2019s mission' : 'visiting'}. ${P.manner} Your greeting is \u201c${P.hi('sir').replace(/,? sir\.?$/, '').replace(/\.$/, '')}\u201d and your leave-taking \u201c${P.bye}\u201d. You care about ${P.word.w} (${P.word.g}). At home: ${P.council}; your faith, ${P.faith}.`;
}

// a people described, for the atlas and the envoys' list: [label, text] rows
export function rows(G, k) {
  const P = PEOPLES[k]; if (!P) return [];
  const known = G?.career?.s?.protocol?.[k] || 0;
  return [
    ['The people.', P.about],
    ['Greeting a guest.', known >= 2 ? `${P.meet.lesson.replace(/^./, (c) => c.toUpperCase())} You have done it properly.` : known ? `${P.meet.lesson.replace(/^./, (c) => c.toUpperCase())}` : 'The Protocol Office has a note on it; you will learn it best by meeting one of them.'],
    ['Their word.', `${cap(P.word.w)}: ${P.word.g}.`],
    ['A guest-gift.', `${cap(P.gift)}.`],
    ['Leave-taking.', `\u201c${P.bye}\u201d`],
  ];
}

// people from abroad about the Capitol on their own business, one from each realm
export const VISITORS = {
  reach: { why: 'a schoolmaster from Vara, come to see the Bronze his grandfather wrote home about', say: 'It is bigger than he said it was.' },
  marches: { why: 'a cheesemaker from Holt, selling at the Esopus market for the summer', say: 'You should try the cheese. Everyone in this town is too thin.' },
  horn: { why: 'a factor for a Sefet trading house, here to buy grain at the Exchange', say: 'Tell me, who in that building actually decides the price of bread?' },
  pale: { why: 'a student from Winterkirk, reading law for a year in the capital', say: 'Your laws are very long. Ours fit on a wall.' },
  rift: { why: 'a clerk to the ferry-wardens of Lowbridge, come to see how the Union keeps its rivers', say: 'Who keeps your river? Nobody here can tell me.' },
  isles: { why: 'a mate off the Gull of Culm, three days in port while she unloads coffee', say: 'A lot of stone here, and very little sea.' },
};
