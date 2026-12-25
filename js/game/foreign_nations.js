// Foreign nations: every country beyond the border is a people of its own, not a reskinned copy of the Republic.
//
// Each foreign nation (the six realms of diplomacy, and every power that later breaks away in geopolitics) carries
// its own cultural fingerprint:
//   - naming: its own male and female given names, family names (patronymics, clan names, house names), name order
//     and honorifics, with no name shared with the Republic's own citizens or with any other nation;
//   - cultural markers: capital and towns, currency, institutions and ministries, customs, dress and insignia,
//     historical perspective, domestic priorities and values;
//   - a fully realized language of its own: orthography, phonology, word order, verb and noun morphology, negation,
//     questions, a core vocabulary (greetings, diplomacy, trade, family, weather, law, honorifics, everyday words),
//     and a compositional sentence generator that writes native sentences with an English gloss and translation;
//   - a speech fingerprint for the offline emergent dialogue engine: native and code-switched greetings, farewells,
//     polite formulas, proverbs, cadence, and the nation's own words;
//   - an inner life in the Jupiter Sentience model: each foreign citizen is a named individual with values, drives,
//     mood, memories, bonds and a loyalty to home, and chooses what to do from those, never from a script;
//   - a climate and latitude profile driving its own natural weather, computed from the calendar and the atmosphere
//     alone (seasonal cycle, latitude, continentality, maritime influence, prevailing winds), never from the story.
//
// Everything is deterministic and offline. Nothing is stored per nation: weather and generated people are worked out
// when asked. Only what a foreign citizen has lived (memories, bonds, mood) is saved, compactly, in career.s.fn.
import { PEOPLES, NAME, CAPITAL, realmOf, nameSource } from './peoples.js';

export const VERSION = 1;

// ------------------------------------------------------------------ small helpers
function hashStr(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngOf(seed) { let a = (typeof seed === 'string' ? hashStr(seed) : seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const seasonOf = (day) => { const mo = (() => { let doy = (((day - 1) % 365) + 365) % 365; const ml = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; let m = 0; while (doy >= ml[m]) { doy -= ml[m]; m++; } return m; })(); return ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][mo]; };
const doyOf = (day) => (((day - 1) % 365) + 365) % 365;

// ================================================================== nation profiles
// V = vocabulary: concept -> [native, english gloss]. Concepts marked * are handled by morphology.
export const NATIONS = {
  reach: {
    id: 'reach', name: 'the Reach', adj: 'Reachish', capital: 'Vara', towns: ['Vara', 'Holt', 'Terpborg', 'Aldkerk'],
    names: {
      m: ['Sibbele', 'Wobbe', 'Tjepke', 'Romke', 'Jarich', 'Liekele', 'Oene', 'Feike', 'Bouwe', 'Homme', 'Tsjerk', 'Durk', 'Sytse', 'Bauke', 'Hidde', 'Tjalling'],
      f: ['Akke', 'Dieuwke', 'Romkje', 'Sijke', 'Antsje', 'Geartsje', 'Wiepkje', 'Fokje', 'Jantsje', 'Tsjaltsje', 'Pytsje', 'Grytsje', 'Ymkje', 'Boukje'],
      last: ['Bonnema', 'Oenema', 'Sibbelts', 'Tjepkema', 'Feitsma', 'Hommema', 'Durkstra', 'Lieuwes', 'Bouwsema', 'Rommerts', 'Jarigsma', 'Sytstra'],
      order: 'given-family', patronymic: null,
    },
    titles: { envoy: 'Gesant', ambassador: 'Heech-Gesant', minister: 'Riedshear', head: 'Stadtholder', scholar: 'Learmaster', athlete: 'Kampioen', soldier: 'Wachtmaster', visitor: 'Gast', elder: 'Elder of the Synod' },
    honorific: { m: 'Hear', f: 'Frou', formal: 'Hear / Frou before the family name' },
    culture: {
      currency: 'the Reach guilder (de gûne)', government: 'the Synod of Elders, who sit for life and name a Stadtholder for nine years',
      ministries: ['the Synod Chancery', 'the Grain Office', 'the Border Watch', 'the Kerk Treasury'],
      customs: ['a glove laid down palm up: I come unarmed; the host lays theirs beside it', 'black bread and smoked fish offered to a guest before any talk of business', 'the Border Roll read aloud in every kerk on the first night of winter'],
      dress: 'oxblood coats, tall fur caps, a black band on the left arm for the border dead',
      history: 'Grain plains settled by kerk communities; a northern border that has cost a son from every village for generations.',
      priorities: ['the border', 'the grain harvest', 'keeping promises', 'honouring the dead'],
      values: { duty: 0.85, honesty: 0.8, faith: 0.85, thrift: 0.7, courage: 0.75, loyalty: 0.85, ambition: 0.4, empathy: 0.5 },
    },
    lang: {
      name: 'Riiksk', endonym: 'it Riiksk', family: 'lowland Frisian-Dutch', order: 'SOV', adjBefore: true,
      orthography: 'Latin; ij, tsj, gû, â, ú; nouns lower case', phonology: 'guttural g /ɣ/, tsj /tʃ/, long û /uː/, falling diphthongs',
      pron: { m: 'de', f: 'de', n: 'it', indef: 'in' }, neg: 'net', q: 'Hawwe', and: 'en', to: 'nei', in: 'yn', of: 'fan',
      pron_: { I: 'ik', you: 'jo', we: 'wy', they: 'hja', my: 'myn', your: 'jou' },
      verb: { inf: 'e', past: 'de', polite: 'wolle jo' }, plural: 'en',
      V: {
        greet: ['Tsjoch', 'steady (greeting)'], farewell: ['Hâld de line', 'hold the line (farewell)'], please: ['asjobleaft', 'please'], thanks: ['tankewol', 'thank you'], yes: ['ja', 'yes'], no: ['nee', 'no'], welcome: ['wolkom', 'welcome'],
        peace: ['frede', 'peace'], trade: ['hannel', 'trade'], grain: ['nôt', 'grain'], border: ['grins', 'border'], bread: ['brea', 'bread'], harvest: ['rispinge', 'harvest'], church: ['tsjerke', 'kerk (church)'], elder: ['âldste', 'elder'], dead: ['dead', 'the dead'], promise: ['ûnthjit', 'promise'],
        family: ['húshâlding', 'family'], mother: ['mem', 'mother'], father: ['heit', 'father'], child: ['bern', 'child'], brother: ['broer', 'brother'],
        weather: ['waar', 'weather'], rain: ['rein', 'rain'], snow: ['snie', 'snow'], wind: ['wyn', 'wind'], sun: ['sinne', 'sun'], winter: ['winter', 'winter'], cold: ['kâld', 'cold'],
        law: ['wet', 'law'], treaty: ['ferdrach', 'treaty'], council: ['ried', 'council'], house: ['hûs', 'house'], guest: ['gast', 'guest'], friend: ['freon', 'friend'], country: ['lân', 'country'], honour: ['eare', 'honour'], duty: ['plicht', 'duty'],
        sea: ['see', 'sea'], river: ['rivier', 'river'], market: ['merk', 'market'], price: ['priis', 'price'], coin: ['gûne', 'guilder'], soldier: ['soldaat', 'soldier'], war: ['oarloch', 'war'], road: ['wei', 'road'], town: ['stêd', 'town'],
        come: ['komm', 'come'], go: ['gean', 'go'], give: ['jaan', 'give'], want: ['woll', 'want'], speak: ['sprekk', 'speak'], keep: ['hâld', 'keep'], see: ['sjen', 'see'], eat: ['yt', 'eat'], remember: ['tink', 'remember'], buy: ['keap', 'buy'], sell: ['ferkeap', 'sell'],
        good: ['goed', 'good'], bad: ['min', 'bad'], long: ['lang', 'long'], old: ['âld', 'old'], new: ['nij', 'new'], strong: ['sterk', 'strong'], honest: ['earlik', 'honest'], hungry: ['hongerich', 'hungry'],
        today: ['hjoed', 'today'], tomorrow: ['moarn', 'tomorrow'], here: ['hjir', 'here'], home: ['thús', 'home'],
      },
      greetings: [['Tsjoch.', 'Steady.'], ['Tsjoch, Hear.', 'Steady, sir.'], ['Wolkom yn frede.', 'Welcome in peace.']],
      farewells: [['Hâld de line.', 'Hold the line.'], ['Gean yn frede.', 'Go in peace.']],
      polite: [['Tankewol, Hear.', 'Thank you, sir.'], ['Asjobleaft.', 'Please.'], ['Mei respekt.', 'With respect.']],
      proverbs: [['In ûnthjit is in grins.', 'A promise is a border.'], ['De deaden telle wy by namme.', 'We count the dead by name.'], ['Earst it brea, dan it wurd.', 'First the bread, then the word.']],
      cadence: 'slow, devout and exact; few words, each meant; long pauses; never mentions money first',
      idiom: ['the Border Roll', 'the kerk', 'hold the line'],
    },
    climate: { zone: 'humid continental grain plain', lat: 52, continentality: 0.65, maritime: 0.2, baseC: 8.5, ampC: 11, wet: 0.42, wind: 0.45, prevailing: 'west', elevation: 40 },
  },

  marches: {
    id: 'marches', name: 'the Free Marches', adj: 'Marcher', capital: 'Holt', towns: ['Holt', 'Brack', 'Pontefranco', 'Sasso Alto'],
    names: {
      m: ['Tullio', 'Ottavio', 'Silvano', 'Renzo', 'Corrado', 'Fabrizio', 'Dario', 'Fulvio', 'Amedeo', 'Leandro', 'Marzio', 'Baldassare', 'Vittorio', 'Sandro'],
      f: ['Orsola', 'Fiammetta', 'Ginevra', 'Lucrezia', 'Donata', 'Vittoria', 'Grazia', 'Palmira', 'Silvana', 'Teodora', 'Adelina', 'Romilda'],
      last: ['Sartori', 'Bellandi', 'Cavalli', 'Rovere', 'Mazza', 'Pavan', 'Orlandi', 'Furlan', 'Trevisan', 'Zanetti', 'Carraro', 'Pellizzari'],
      order: 'given-family', patronymic: null,
    },
    titles: { envoy: 'Inviato', ambassador: 'Ambasciatore', minister: 'Consigliere', head: 'Landammann', scholar: 'Dottore', athlete: 'Campione', soldier: 'Capitano', visitor: 'Ospite', elder: 'Anziano del Cantone' },
    honorific: { m: 'Signor', f: 'Signora', formal: 'Signor / Signora, or Messere in council' },
    culture: {
      currency: 'the Marcher lira (la lira franca)', government: 'the Diet at the Free Bridge; a Landammann presides for a year, then the next canton',
      ministries: ['the Cantonal Chancery', 'the Office of Boundary Stones', 'the Grain Market Board', 'the Bridge Toll'],
      customs: ['nothing is settled standing up; a guest is seated and offered wine', 'every family knows who moved which boundary stone, and when', 'a round of hard cheese is the proper guest-gift'],
      dress: 'wool coats in hill-green and russet, felt hats, a leather satchel with the canton seal',
      history: 'Free cantons of farmers and vintners who confederated at the Free Bridge; long memories about where the borders run.',
      priorities: ['the border stones', 'grain prices', 'cantonal rights', 'the vineyards'],
      values: { duty: 0.65, honesty: 0.75, faith: 0.6, thrift: 0.8, courage: 0.55, loyalty: 0.7, ambition: 0.5, empathy: 0.65 },
    },
    lang: {
      name: 'Marchese', endonym: 'el Marchès', family: 'northern Romance', order: 'SVO', adjBefore: false,
      orthography: 'Latin; accents on final vowels (è, à), ch before e/i, -ès endings', phonology: 'open vowels, rolled r, soft s between vowels, stress usually penultimate',
      pron: { m: 'el', f: 'la', n: 'el', indef: 'un' }, neg: 'no', q: 'Dime', and: 'e', to: 'a', in: 'in', of: 'de',
      pron_: { I: 'mi', you: 'vu', we: 'nu', they: 'lor', my: 'me', your: 'vostro' },
      verb: { inf: 'ar', past: 'ava', polite: 'vorìa' }, plural: 'i',
      V: {
        greet: ['Bona tèra', 'good earth (greeting)'], farewell: ['Varda i sassi', 'mind your stones (farewell)'], please: ['par piaser', 'please'], thanks: ['gràsie', 'thank you'], yes: ['sì', 'yes'], no: ['no', 'no'], welcome: ['benvegnù', 'welcome'],
        peace: ['pase', 'peace'], trade: ['comèrcio', 'trade'], grain: ['gran', 'grain'], border: ['confin', 'border'], bread: ['pan', 'bread'], harvest: ['racòlto', 'harvest'], stone: ['sasso', 'boundary stone'], vineyard: ['vigna', 'vineyard'], cheese: ['formàio', 'cheese'], wine: ['vin', 'wine'], canton: ['canton', 'canton'],
        family: ['famèia', 'family'], mother: ['mare', 'mother'], father: ['pare', 'father'], child: ['fiòl', 'child'], brother: ['fradèl', 'brother'],
        weather: ['tenp', 'weather'], rain: ['piova', 'rain'], snow: ['neve', 'snow'], wind: ['vento', 'wind'], sun: ['sol', 'sun'], winter: ['inverno', 'winter'], cold: ['fredo', 'cold'],
        law: ['lege', 'law'], treaty: ['tratà', 'treaty'], council: ['dieta', 'diet (council)'], house: ['casa', 'house'], guest: ['òspite', 'guest'], friend: ['amigo', 'friend'], country: ['tèra', 'land, country'], honour: ['onor', 'honour'], duty: ['dover', 'duty'],
        sea: ['mar', 'sea'], river: ['fiume', 'river'], market: ['marcà', 'market'], price: ['prèsio', 'price'], coin: ['lira', 'lira'], soldier: ['soldà', 'soldier'], war: ['guèra', 'war'], road: ['strada', 'road'], town: ['borg', 'town'], bridge: ['ponte', 'bridge'],
        come: ['vegn', 'come'], go: ['and', 'go'], give: ['d', 'give'], want: ['vol', 'want'], speak: ['parl', 'speak'], keep: ['tegni', 'keep'], see: ['vard', 'see'], eat: ['magn', 'eat'], remember: ['record', 'remember'], buy: ['compr', 'buy'], sell: ['vend', 'sell'], sit: ['sent', 'sit'],
        good: ['bon', 'good'], bad: ['cativo', 'bad'], long: ['longo', 'long'], old: ['vècio', 'old'], new: ['novo', 'new'], strong: ['forte', 'strong'], honest: ['onesto', 'honest'], hungry: ['famà', 'hungry'],
        today: ['ancò', 'today'], tomorrow: ['doman', 'tomorrow'], here: ['qua', 'here'], home: ['casa', 'home'],
      },
      greetings: [['Bona tèra.', 'Good earth.'], ['Bona tèra, Signor.', 'Good earth, sir.'], ['Benvegnù, òspite.', 'Welcome, guest.']],
      farewells: [['Varda i sassi.', 'Mind your stones.'], ['Bona strada.', 'Good road.']],
      polite: [['Gràsie, Signora.', 'Thank you, madam.'], ['Par piaser, sentève.', 'Please, sit down.'], ['Con rispeto.', 'With respect.']],
      proverbs: [['Chi move un sasso, move un confin.', 'Who moves a stone moves a border.'], ['Niente se decide in piè.', 'Nothing is decided standing up.'], ['El vin bon vol tempo.', 'Good wine takes time.']],
      cadence: 'warm, unhurried, hospitable; invites you to sit; refers everything back to the cantons and the grandfathers',
      idiom: ['the stones', 'the Free Bridge', 'the cantons'],
    },
    climate: { zone: 'temperate foothill', lat: 46, continentality: 0.45, maritime: 0.25, baseC: 11, ampC: 9.5, wet: 0.5, wind: 0.6, prevailing: 'north', elevation: 420 },
  },

  horn: {
    id: 'horn', name: 'the Horn League', adj: 'Hornish', capital: 'Sefet', towns: ['Sefet', 'Qasr', 'Mina al-Sur', 'Dar al-Tujjar'],
    names: {
      m: ['Bassam', 'Munir', 'Adnan', 'Jamal', 'Ghassan', 'Walid', 'Marwan', 'Qasim', 'Burhan', 'Idris', 'Luay', 'Suhayl', 'Tamim'],
      f: ['Najwa', 'Suha', 'Maysa', 'Dalal', 'Rasha', 'Amani', 'Bushra', 'Lamis', 'Widad', 'Thuraya', 'Inas', 'Sahar'],
      last: ['Qasimi', 'Hamarneh', 'Zureikat', 'Najjar', 'Kattan', 'Bitar', 'Halabi', 'Safadi', 'Masri', 'Antoun', 'Karam', 'Daoud'],
      order: 'given-family (house); ibn/bint patronymic in formal address', patronymic: { m: 'ibn', f: 'bint' },
    },
    titles: { envoy: 'Safir', ambassador: 'Safir Kabir', minister: 'Wazir', head: 'Consul-General (Qunsul Aam)', scholar: 'Hakim', athlete: 'Batal', soldier: 'Qaid', visitor: 'Dayf', elder: 'Consul of the Harbour' },
    honorific: { m: 'Sayyid', f: 'Sayyida', formal: 'Sayyid / Sayyida; traders address one another as Sharik (partner)' },
    culture: {
      currency: 'the Sefet dinar', government: 'the Council of Consuls: one consul from each of the eleven harbours, elected by its guilds; a Consul-General speaks for the League',
      ministries: ['the Harbour Guilds', 'the Counting House', 'the Quay Courts', 'the Customs of the Eleven Harbours'],
      customs: ['coffee is served before any negotiation; refusing it is refusing the talk', 'the tally: what each house owes every other, kept in the head and never written down', 'a debt is a bond, and a bond is a friendship'],
      dress: 'light linen robes over tailored coats, gold-thread sashes in harbour colours, signet rings of the trading house',
      history: 'Eleven harbours joined by trade rather than conquest; everything has a price, and the price is negotiable.',
      priorities: ['open trade', 'low tariffs', 'the sea lanes', 'the honour of the tally'],
      values: { duty: 0.6, honesty: 0.8, faith: 0.55, thrift: 0.75, courage: 0.5, loyalty: 0.7, ambition: 0.8, empathy: 0.6 },
    },
    lang: {
      name: 'Safati', endonym: 'Safatiyya', family: 'southern Semitic harbour tongue', order: 'VSO', adjBefore: false,
      orthography: 'Latin transliteration; q, kh, sh, long vowels doubled (aa, ii, uu)', phonology: 'emphatic q and t, pharyngeal h (h), kh /x/, geminate consonants',
      pron: { m: 'al-', f: 'al-', n: 'al-', indef: '' }, neg: 'la', q: 'Hal', and: 'wa', to: 'ila', in: 'fi', of: 'min',
      pron_: { I: 'ana', you: 'anta', we: 'nahnu', they: 'hum', my: '-i', your: '-ak' },
      verb: { inf: '', past: '', polite: 'law samaht' }, plural: '-at',
      V: {
        greet: ['wahid wa wahid', 'one and one (greeting)'], farewell: ['nahnu sawa', 'we are square (farewell)'], please: ['min fadlak', 'please'], thanks: ['shukran', 'thank you'], yes: ['naam', 'yes'], no: ['la', 'no'], welcome: ['ahlan', 'welcome'],
        peace: ['salam', 'peace'], trade: ['tijara', 'trade'], grain: ['qamh', 'grain'], border: ['hudud', 'border'], bread: ['khubz', 'bread'], harbour: ['mina', 'harbour'], coffee: ['qahwa', 'coffee'], tally: ['hisab', 'tally, account'], debt: ['dayn', 'debt'], price: ['thaman', 'price'], gold: ['dhahab', 'gold'], partner: ['sharik', 'partner'],
        family: ['aila', 'family'], mother: ['umm', 'mother'], father: ['ab', 'father'], child: ['walad', 'child'], brother: ['akh', 'brother'],
        weather: ['taqs', 'weather'], rain: ['matar', 'rain'], snow: ['thalj', 'snow'], wind: ['rih', 'wind'], sun: ['shams', 'sun'], winter: ['shita', 'winter'], cold: ['barid', 'cold'], heat: ['harr', 'heat'],
        law: ['qanun', 'law'], treaty: ['muahada', 'treaty'], council: ['majlis', 'council'], house: ['bayt', 'house'], guest: ['dayf', 'guest'], friend: ['sadiq', 'friend'], country: ['bilad', 'country'], honour: ['sharaf', 'honour'], duty: ['wajib', 'duty'],
        sea: ['bahr', 'sea'], river: ['nahr', 'river'], market: ['suq', 'market'], coin: ['dinar', 'dinar'], ship: ['safina', 'ship'], soldier: ['jundi', 'soldier'], war: ['harb', 'war'], road: ['tariq', 'road'], town: ['madina', 'town'],
        come: ['jaa', 'come'], go: ['dhahab', 'go'], give: ['ataa', 'give'], want: ['arad', 'want'], speak: ['takallam', 'speak'], keep: ['hafiz', 'keep'], see: ['raa', 'see'], eat: ['akal', 'eat'], remember: ['tadhakkar', 'remember'], buy: ['ishtara', 'buy'], sell: ['baa', 'sell'], drink: ['sharib', 'drink'],
        good: ['tayyib', 'good'], bad: ['sayyi', 'bad'], long: ['tawil', 'long'], old: ['qadim', 'old'], new: ['jadid', 'new'], strong: ['qawi', 'strong'], honest: ['amin', 'honest'], hungry: ['jaiaan', 'hungry'],
        today: ['alyawm', 'today'], tomorrow: ['ghadan', 'tomorrow'], here: ['huna', 'here'], home: ['watan', 'home'],
      },
      greetings: [['Wahid wa wahid.', 'One and one.'], ['Ahlan, ya dayf.', 'Welcome, guest.'], ['Salam ala al-mina.', 'Peace upon the harbour.']],
      farewells: [['Nahnu sawa.', 'We are square.'], ['Ma‘a as-salama.', 'Go with peace.']],
      polite: [['Shukran, ya sayyid.', 'Thank you, sir.'], ['Qahwa, min fadlak?', 'Coffee, please?'], ['Ma‘a al-ihtiram.', 'With respect.']],
      proverbs: [['Ad-dayn rabita.', 'A debt is a bond.'], ['Al-hisab fi al-qalb, la fi al-waraq.', 'The tally is in the heart, not on paper.'], ['Kull shay lahu thaman.', 'Everything has a price.']],
      cadence: 'quick, warm, bargaining rhythm; questions answered with questions; offers coffee; speaks of partners and prices',
      idiom: ['the tally', 'the eleven harbours', 'we are square'],
    },
    climate: { zone: 'hot semi-arid coast', lat: 33, continentality: 0.3, maritime: 0.55, baseC: 21, ampC: 7, wet: 0.18, wind: 0.5, prevailing: 'north-west', elevation: 15 },
  },

  pale: {
    id: 'pale', name: 'the Pale', adj: 'Pale', capital: 'Winterkirk', towns: ['Winterkirk', 'Sela', 'Jääsalmi', 'Valkeakoski'],
    names: {
      m: ['Aatos', 'Onni', 'Tapio', 'Kalevi', 'Unto', 'Heimo', 'Vilho', 'Otso', 'Sampsa', 'Taisto', 'Yrjö', 'Voitto', 'Pentti'],
      f: ['Kyllikki', 'Orvokki', 'Terttu', 'Hillevi', 'Ritva', 'Vieno', 'Marjatta', 'Sirkka', 'Annikki', 'Tuulikki', 'Pihla', 'Lumi'],
      last: ['Talvela', 'Routio', 'Hankila', 'Pakkanen', 'Lumme', 'Halla', 'Jokela', 'Mäkelä', 'Rantala', 'Koivula', 'Ojala', 'Kuusela'],
      order: 'given-family', patronymic: null,
    },
    titles: { envoy: 'Lähettiläs', ambassador: 'Suurlähettiläs', minister: 'Neuvos', head: 'Marshal-Regent (Marsalkka)', scholar: 'Oppinut', athlete: 'Mestari', soldier: 'Eversti', visitor: 'Vieras', elder: 'Director of the Directorate' },
    honorific: { m: 'Herra', f: 'Rouva', formal: 'Herra / Rouva; the Pale rarely uses titles in speech at all' },
    culture: {
      currency: 'the Pale markka', government: 'the Directorate: the marshals and the heads of the iron cartels, with the Marshal-Regent in the chair',
      ministries: ['the Directorate', 'the Iron Cartels', 'the Winter Stores', 'the Northern Garrisons'],
      customs: ['a white candle that burns one whole winter night is the guest-gift', 'patience is measured in winters; one who cannot wait one out is not trusted', 'silence is an answer'],
      dress: 'pale grey and ice-blue greatcoats, white fur collars, steel pins of rank',
      history: 'A cold northern country that survived by patience, iron and stores; it never moves first and never blinks.',
      priorities: ['being left out of others\' quarrels', 'the border', 'the iron trade', 'the winter stores'],
      values: { duty: 0.8, honesty: 0.85, faith: 0.5, thrift: 0.85, courage: 0.7, loyalty: 0.75, ambition: 0.45, empathy: 0.4 },
    },
    lang: {
      name: 'Vaalei', endonym: 'Vaalei kieli', family: 'northern Finnic', order: 'SOV', adjBefore: true, agglut: true,
      orthography: 'Latin; ä, ö, doubled vowels for length; no articles', phonology: 'vowel harmony, long vowels, fixed first-syllable stress, no voiced stops',
      pron: { m: '', f: '', n: '', indef: '' }, neg: 'ei', q: 'ko', and: 'ja', to: 'ille', in: 'ssa', of: 'n',
      pron_: { I: 'minä', you: 'te', we: 'me', they: 'he', my: 'minun', your: 'teidän' },
      verb: { inf: 'a', past: 'i', polite: 'voisitteko' }, plural: 't',
      V: {
        greet: ['Olen täällä', 'I am here (greeting)'], farewell: ['Muistamme tämän', 'we will remember this (farewell)'], please: ['ole hyvä', 'please'], thanks: ['kiitos', 'thank you'], yes: ['kyllä', 'yes'], no: ['ei', 'no'], welcome: ['tervetuloa', 'welcome'],
        peace: ['rauha', 'peace'], trade: ['kauppa', 'trade'], grain: ['vilja', 'grain'], border: ['raja', 'border'], bread: ['leipä', 'bread'], iron: ['rauta', 'iron'], candle: ['kynttilä', 'candle'], patience: ['kärsivällisyys', 'patience'], silence: ['hiljaisuus', 'silence'],
        family: ['perhe', 'family'], mother: ['äiti', 'mother'], father: ['isä', 'father'], child: ['lapsi', 'child'], brother: ['veli', 'brother'],
        weather: ['sää', 'weather'], rain: ['sade', 'rain'], snow: ['lumi', 'snow'], wind: ['tuuli', 'wind'], sun: ['aurinko', 'sun'], winter: ['talvi', 'winter'], cold: ['kylmä', 'cold'], ice: ['jää', 'ice'],
        law: ['laki', 'law'], treaty: ['sopimus', 'treaty'], council: ['neuvosto', 'council'], house: ['talo', 'house'], guest: ['vieras', 'guest'], friend: ['ystävä', 'friend'], country: ['maa', 'country'], honour: ['kunnia', 'honour'], duty: ['velvollisuus', 'duty'],
        sea: ['meri', 'sea'], river: ['joki', 'river'], market: ['tori', 'market'], price: ['hinta', 'price'], coin: ['markka', 'markka'], soldier: ['sotilas', 'soldier'], war: ['sota', 'war'], road: ['tie', 'road'], town: ['kaupunki', 'town'],
        come: ['tul', 'come'], go: ['men', 'go'], give: ['anta', 'give'], want: ['tahto', 'want'], speak: ['puhu', 'speak'], keep: ['pitä', 'keep'], see: ['näk', 'see'], eat: ['syö', 'eat'], remember: ['muista', 'remember'], buy: ['osta', 'buy'], sell: ['myy', 'sell'], wait: ['odotta', 'wait'],
        good: ['hyvä', 'good'], bad: ['huono', 'bad'], long: ['pitkä', 'long'], old: ['vanha', 'old'], new: ['uusi', 'new'], strong: ['vahva', 'strong'], honest: ['rehellinen', 'honest'], hungry: ['nälkäinen', 'hungry'], patient: ['kärsivällinen', 'patient'],
        today: ['tänään', 'today'], tomorrow: ['huomenna', 'tomorrow'], here: ['täällä', 'here'], home: ['koti', 'home'],
      },
      greetings: [['Olen täällä.', 'I am here.'], ['Tervetuloa.', 'Welcome.']],
      farewells: [['Muistamme tämän.', 'We will remember this.'], ['Hyvää talvea.', 'Good winter.']],
      polite: [['Kiitos.', 'Thank you.'], ['Ole hyvä.', 'Please.']],
      proverbs: [['Talvi mittaa miehen.', 'Winter measures a person.'], ['Hiljaisuus on vastaus.', 'Silence is an answer.'], ['Rauta ei kiirehdi.', 'Iron does not hurry.']],
      cadence: 'sparse, quiet, long silences; one clause at a time; answers late and exactly; never first to speak',
      idiom: ['the long winter', 'the Directorate', 'measured in winters'],
    },
    climate: { zone: 'subarctic continental', lat: 64, continentality: 0.85, maritime: 0.1, baseC: 0.5, ampC: 15, wet: 0.45, wind: 0.4, prevailing: 'north-east', elevation: 180 },
  },

  rift: {
    id: 'rift', name: 'the Rift', adj: 'Riftish', capital: 'Lowbridge', towns: ['Lowbridge', 'Dunscar', 'Fossvik', 'Elvegard'],
    names: {
      m: ['Sigurd', 'Håkon', 'Erlend', 'Torgeir', 'Oddvar', 'Steinar', 'Kjetil', 'Brynjulf', 'Vemund', 'Asbjørn', 'Halldor', 'Torstein'],
      f: ['Åsne', 'Torbjørg', 'Gunnhild', 'Herdis', 'Jorunn', 'Magnhild', 'Oddrun', 'Bergljot', 'Sigrun', 'Alvhild', 'Tordis'],
      last: ['Fossheim', 'Elvestad', 'Vikdal', 'Bruvoll', 'Lidheim', 'Skarsgard', 'Tveiten', 'Kvernvik', 'Hovland', 'Sundal', 'Bakken', 'Nesheim'],
      order: 'given-family', patronymic: { m: 'son of', f: 'daughter of' },
    },
    titles: { envoy: 'Sendebud', ambassador: 'Storutsending', minister: 'Rådmann', head: 'First Reeve (Førsterev)', scholar: 'Lærd', athlete: 'Kjempe', soldier: 'Hirdmann', visitor: 'Gjest', elder: 'Reeve of the River' },
    honorific: { m: 'Herr', f: 'Fru', formal: 'Herr / Fru, and the office: Reeve, Warden' },
    culture: {
      currency: 'the Rift daler', government: 'the Council of Reeves by the weir; the ferry-wardens and the dam-keepers settle most things before it sits',
      ministries: ['the Reeves\' Table', 'the Ferry Wardens', 'the Dam Keepers', 'the River Court'],
      customs: ['open hands shown on greeting: nothing hidden', 'a jar of smoked eel from the weir is the guest-gift', 'a slight to the river or the country is remembered twice as long'],
      dress: 'deep red wool, river-grey cloaks, carved wooden river-tokens on a cord',
      history: 'A river people in a deep valley; whoever keeps the river keeps the vote; devout in their own quiet way and quick to feel slighted.',
      priorities: ['the river and its keeping', 'loans and fair terms', 'a seat at the river treaty', 'honour'],
      values: { duty: 0.7, honesty: 0.8, faith: 0.6, thrift: 0.6, courage: 0.8, loyalty: 0.8, ambition: 0.55, empathy: 0.5 },
    },
    lang: {
      name: 'Riftmål', endonym: 'Riftmål', family: 'north-western Norse', order: 'V2', adjBefore: true,
      orthography: 'Latin; ø, å, æ; suffixed definite article', phonology: 'pitch accent, ø /ø/, kj /ç/, retroflex rd and rn',
      pron: { m: 'ein', f: 'ei', n: 'eit', indef: 'ein' }, def: { m: 'en', f: 'a', n: 'et' }, neg: 'ikkje', q: '', and: 'og', to: 'til', in: 'i', of: 'av',
      pron_: { I: 'eg', you: 'De', we: 'vi', they: 'dei', my: 'min', your: 'Dykkar' },
      verb: { inf: 'e', past: 'a', polite: 'vil De' }, plural: 'ar',
      V: {
        greet: ['opne hender', 'open hands (greeting)'], farewell: ['pass vatnet', 'mind the water (farewell)'], please: ['ver så god', 'please'], thanks: ['takk', 'thank you'], yes: ['ja', 'yes'], no: ['nei', 'no'], welcome: ['velkomen', 'welcome'],
        peace: ['fred', 'peace'], trade: ['handel', 'trade'], grain: ['korn', 'grain'], border: ['grense', 'border'], bread: ['brød', 'bread'], ferry: ['ferje', 'ferry'], dam: ['dam', 'dam'], weir: ['fiskegard', 'weir'], eel: ['ål', 'eel'], reeve: ['fut', 'reeve'],
        family: ['familie', 'family'], mother: ['mor', 'mother'], father: ['far', 'father'], child: ['barn', 'child'], brother: ['bror', 'brother'],
        weather: ['vêr', 'weather'], rain: ['regn', 'rain'], snow: ['snø', 'snow'], wind: ['vind', 'wind'], sun: ['sol', 'sun'], winter: ['vinter', 'winter'], cold: ['kald', 'cold'], flood: ['flaum', 'flood'],
        law: ['lov', 'law'], treaty: ['avtale', 'treaty'], council: ['råd', 'council'], house: ['hus', 'house'], guest: ['gjest', 'guest'], friend: ['ven', 'friend'], country: ['land', 'country'], honour: ['ære', 'honour'], duty: ['plikt', 'duty'],
        sea: ['hav', 'sea'], river: ['elv', 'river'], market: ['torg', 'market'], price: ['pris', 'price'], coin: ['daler', 'daler'], soldier: ['soldat', 'soldier'], war: ['krig', 'war'], road: ['veg', 'road'], town: ['by', 'town'], bridge: ['bru', 'bridge'],
        come: ['kom', 'come'], go: ['gå', 'go'], give: ['gjev', 'give'], want: ['vil', 'want'], speak: ['tal', 'speak'], keep: ['hald', 'keep'], see: ['sjå', 'see'], eat: ['et', 'eat'], remember: ['hugs', 'remember'], buy: ['kjøp', 'buy'], sell: ['sel', 'sell'],
        good: ['god', 'good'], bad: ['dårleg', 'bad'], long: ['lang', 'long'], old: ['gammal', 'old'], new: ['ny', 'new'], strong: ['sterk', 'strong'], honest: ['ærleg', 'honest'], hungry: ['svolten', 'hungry'],
        today: ['i dag', 'today'], tomorrow: ['i morgon', 'tomorrow'], here: ['her', 'here'], home: ['heim', 'home'],
      },
      greetings: [['Opne hender.', 'Open hands.'], ['Opne hender, Herr.', 'Open hands, sir.'], ['Velkomen til elva.', 'Welcome to the river.']],
      farewells: [['Pass vatnet.', 'Mind the water.'], ['Far vel.', 'Fare well.']],
      polite: [['Takk, Fru.', 'Thank you, madam.'], ['Ver så god.', 'Please.'], ['Med vyrdnad.', 'With respect.']],
      proverbs: [['Den som held elva, held røysta.', 'Whoever keeps the river keeps the vote.'], ['Opne hender, tomme ermar.', 'Open hands, empty sleeves (nothing hidden).'], ['Elva hugsar.', 'The river remembers.']],
      cadence: 'direct and plain, asks for plain speech; quick to warm and quicker to bristle; river imagery',
      idiom: ['the keeping', 'the weir', 'the ferry-wardens'],
    },
    climate: { zone: 'wet river valley, oceanic-continental', lat: 58, continentality: 0.4, maritime: 0.6, baseC: 6.5, ampC: 9, wet: 0.68, wind: 0.5, prevailing: 'south-west', elevation: 90 },
  },

  isles: {
    id: 'isles', name: 'the Salt Isles', adj: 'Island', capital: 'Culm', towns: ['Culm', 'Skerry', 'Innis Mòr', 'Port nan Long'],
    names: {
      m: ['Tormod', 'Aonghas', 'Eachann', 'Somhairle', 'Dùghall', 'Maol Chaluim', 'Gilleasbuig', 'Tearlach', 'Uilleam', 'Iomhar', 'Coinneach'],
      f: ['Beathag', 'Oighrig', 'Mòrag', 'Seonag', 'Ceit', 'Flòraidh', 'Raonaid', 'Ùna', 'Peigi', 'Marsaili', 'Cairistìona'],
      last: ['MacAsgaill', 'MacFhionghain', 'MacGuaire', 'MacIllEathain', 'MacShuibhne', 'NicLeòid', 'MacAmhlaigh', 'MacÌomhair', 'MacRath', 'Mac a\' Ghobhainn'],
      order: 'given-family (clan); patronymic mac/nic in formal address', patronymic: { m: 'mac', f: 'nic' },
    },
    titles: { envoy: 'Teachdaire', ambassador: 'Àrd-theachdaire', minister: 'Comhairliche', head: 'Lord Speaker of the Moot (Ceann-labhairt)', scholar: 'Sgoilear', athlete: 'Curaidh', soldier: 'Caiptean', visitor: 'Aoigh', elder: 'Clan Head (Ceann-cinnidh)' },
    honorific: { m: 'A mhaighstir', f: 'A bhana-mhaighstir', formal: 'clan name used with mac/nic; captains addressed by their ship' },
    culture: {
      currency: 'the Isles crown (an crùn)', government: 'the clan heads at the Moot Stone above the harbour, with a Lord Speaker chosen at midsummer',
      ministries: ['the Moot', 'the Harbour Masters', 'the Fleet Captains', 'the Lighthouse Keepers'],
      customs: ['the weather is asked after before anything else', 'a bottle of island spirit and smoked mussels as the guest-gift', 'a chapel on the headland for every lost boat'],
      dress: 'sea-green and cream wool, oilskin cloaks, clan sashes pinned with a brass gull',
      history: 'Islanders whose whole life runs along the sea lanes; sailors who want the lanes open and their fleet left alone.',
      priorities: ['the sea lanes', 'the fishing grounds', 'the fleet', 'clan honour'],
      values: { duty: 0.7, honesty: 0.7, faith: 0.7, thrift: 0.65, courage: 0.8, loyalty: 0.85, ambition: 0.5, empathy: 0.65 },
    },
    lang: {
      name: 'Gàidhlig an t-Salainn', endonym: 'Gàidhlig an t-Salainn', family: 'insular Gaelic', order: 'VSO', adjBefore: false,
      orthography: 'Latin; grave accents on long vowels (à, ò), leniting h (bh, mh, dh), clan names Mac-', phonology: 'broad and slender consonants, lenition, preaspiration, stress on the first syllable',
      pron: { m: 'an', f: 'an', n: 'an', indef: '' }, neg: 'chan', q: 'A bheil', and: 'agus', to: 'gu', in: 'ann an', of: 'de',
      pron_: { I: 'mi', you: 'sibh', we: 'sinn', they: 'iad', my: 'mo', your: 'ur' },
      verb: { inf: '', past: '', polite: 'an toil leibh' }, plural: 'an',
      V: {
        greet: ['gaoth mhath', 'fair wind (greeting)'], farewell: ['cùm a ceann suas', 'keep her head up (farewell)'], please: ['mas e ur toil e', 'please'], thanks: ['tapadh leibh', 'thank you'], yes: ['tha', 'yes'], no: ['chan eil', 'no'], welcome: ['fàilte', 'welcome'],
        peace: ['sìth', 'peace'], trade: ['malairt', 'trade'], grain: ['gràn', 'grain'], border: ['crìoch', 'border'], bread: ['aran', 'bread'], lane: ['slighe', 'sea lane'], boat: ['bàta', 'boat'], fleet: ['cabhlach', 'fleet'], fish: ['iasg', 'fish'], clan: ['cinneadh', 'clan'], harbour: ['caladh', 'harbour'], island: ['eilean', 'island'],
        family: ['teaghlach', 'family'], mother: ['màthair', 'mother'], father: ['athair', 'father'], child: ['pàiste', 'child'], brother: ['bràthair', 'brother'],
        weather: ['aimsìr', 'weather'], rain: ['uisge', 'rain'], snow: ['sneachd', 'snow'], wind: ['gaoth', 'wind'], sun: ['grian', 'sun'], winter: ['geamhradh', 'winter'], cold: ['fuar', 'cold'], storm: ['stoirm', 'storm'], tide: ['lìonadh', 'tide'],
        law: ['lagh', 'law'], treaty: ['cùmhnant', 'treaty'], council: ['mòd', 'moot (council)'], house: ['taigh', 'house'], guest: ['aoigh', 'guest'], friend: ['caraid', 'friend'], country: ['dùthaich', 'country'], honour: ['urram', 'honour'], duty: ['dleastanas', 'duty'],
        sea: ['muir', 'sea'], river: ['abhainn', 'river'], market: ['margadh', 'market'], price: ['prìs', 'price'], coin: ['crùn', 'crown'], ship: ['long', 'ship'], soldier: ['saighdear', 'soldier'], war: ['cogadh', 'war'], road: ['rathad', 'road'], town: ['baile', 'town'],
        come: ['thig', 'come'], go: ['rach', 'go'], give: ['thoir', 'give'], want: ['iarr', 'want'], speak: ['bruidhinn', 'speak'], keep: ['cùm', 'keep'], see: ['faic', 'see'], eat: ['ith', 'eat'], remember: ['cuimhnich', 'remember'], buy: ['ceannaich', 'buy'], sell: ['reic', 'sell'], sail: ['seòl', 'sail'],
        good: ['math', 'good'], bad: ['dona', 'bad'], long: ['fada', 'long'], old: ['sean', 'old'], new: ['ùr', 'new'], strong: ['làidir', 'strong'], honest: ['onarach', 'honest'], hungry: ['acrach', 'hungry'], fair: ['ciùin', 'fair (of weather)'],
        today: ['an-diugh', 'today'], tomorrow: ['a-màireach', 'tomorrow'], here: ['an seo', 'here'], home: ['dhachaigh', 'home'],
      },
      greetings: [['Gaoth mhath.', 'Fair wind.'], ['Fàilte don chaladh.', 'Welcome to the harbour.'], ['Dè an aimsir a th\' agaibh?', 'What weather do you have?']],
      farewells: [['Cùm a ceann suas.', 'Keep her head up.'], ['Slàn leibh.', 'Farewell.']],
      polite: [['Tapadh leibh.', 'Thank you.'], ['Mas e ur toil e.', 'Please.']],
      proverbs: [['Bidh an làn mara a\' tilleadh.', 'The tide comes back.'], ['Cha bhi soirbheas an-còmhnaidh.', 'The wind is not always fair.'], ['Is fheàrr long bheag na bhith gun long.', 'A small ship is better than none.']],
      cadence: 'sociable and weather-minded, asks after the wind and the lanes, story-telling rhythm, cousins and boats',
      idiom: ['the lanes', 'the Moot Stone', 'the Grey Banks'],
    },
    climate: { zone: 'cool maritime oceanic', lat: 57, continentality: 0.1, maritime: 0.95, baseC: 8.5, ampC: 5.5, wet: 0.72, wind: 0.85, prevailing: 'south-west', elevation: 30 },
  },
};

// powers that can break away in geopolitics (geopolitics.js NEW_NAMES); each gets its own fingerprint too
export const RISEN = {
  'the Grey Coast': 'grey', 'the Amber Union': 'amber', 'the Northwater League': 'northwater', 'the Verdant Compact': 'verdant',
  'the Iron Cantons': 'iron', 'the Lantern Republic': 'lantern', 'the Copper Dominion': 'copper', 'the Tidewater Federation': 'tidewater',
};
Object.assign(NATIONS, {
  grey: {
    id: 'grey', name: 'the Grey Coast', adj: 'Coastal', capital: 'Greyhaven', towns: ['Greyhaven', 'Slatewick'], risen: true,
    names: { m: ['Branoc', 'Kerensa', 'Jago', 'Pascoe', 'Tewenn', 'Lowen', 'Cadoc'], f: ['Morwenna', 'Elowen', 'Demelza', 'Tamsyn', 'Senara', 'Lowenna', 'Endellion'], last: ['Trevethan', 'Penhaligon', 'Roskelley', 'Tregonning', 'Nancarrow', 'Polglaze', 'Carlyon'], order: 'given-family' },
    titles: { envoy: 'Kannas', ambassador: 'Penn-kannas', minister: 'Kussulyer', head: 'Harbour Warden', scholar: 'Skoler', athlete: 'Kampyor', visitor: 'Ostys' },
    honorific: { m: 'Mester', f: 'Mestres', formal: 'Mester / Mestres' },
    culture: { currency: 'the slate penny', government: 'the Harbour Wardens, one for each slate port', ministries: ['the Slate Ports', 'the Wreck Court', 'the Tide Registry'], customs: ['a slate token is exchanged before trade', 'wreck salvage is shared by the tide rule'], dress: 'slate-grey oilskins, woad-blue scarves', history: 'A coast of slate quarries and wreckers that broke away to run its own ports.', priorities: ['the ports', 'salvage rights', 'slate exports'], values: { duty: 0.6, honesty: 0.65, faith: 0.5, thrift: 0.8, courage: 0.7, loyalty: 0.6, ambition: 0.7, empathy: 0.5 } },
    lang: {
      name: 'Kernevek', endonym: 'Kernewek', family: 'south-western Brythonic', order: 'VSO', adjBefore: false,
      orthography: 'Latin; k for c, dh, gh, final -ek', phonology: 'stress on the penult, dh /ð/, gh lost or /h/',
      pron: { m: 'an', f: 'an', n: 'an', indef: '' }, neg: 'ny', q: 'Eus', and: 'ha', to: 'dhe', in: 'yn', of: 'a',
      pron_: { I: 'my', you: 'hwi', we: 'ni', they: 'i', my: 'ow', your: 'agas' }, verb: { inf: '', past: '', polite: '' }, plural: 'ow',
      V: {
        greet: ['dydh da', 'good day'], farewell: ['dew genes', 'God be with you'], please: ['mar pleg', 'please'], thanks: ['meur ras', 'thank you'], yes: ['ya', 'yes'], no: ['na', 'no'], welcome: ['dynnargh', 'welcome'],
        peace: ['kres', 'peace'], trade: ['kenwerth', 'trade'], grain: ['ys', 'grain'], border: ['or', 'border'], bread: ['bara', 'bread'], harbour: ['porth', 'harbour'], slate: ['kylas', 'slate'], tide: ['mortid', 'tide'], coast: ['arvoryow', 'coast'],
        family: ['teylu', 'family'], mother: ['mamm', 'mother'], father: ['tas', 'father'], child: ['flogh', 'child'], brother: ['broder', 'brother'],
        weather: ['kewer', 'weather'], rain: ['glaw', 'rain'], snow: ['ergh', 'snow'], wind: ['gwyns', 'wind'], sun: ['howl', 'sun'], winter: ['gwav', 'winter'], cold: ['yeyn', 'cold'], storm: ['hager-awel', 'storm'],
        law: ['lagha', 'law'], treaty: ['ambos', 'treaty'], council: ['konsel', 'council'], house: ['chi', 'house'], guest: ['ostys', 'guest'], friend: ['koweth', 'friend'], country: ['pow', 'country'], honour: ['enor', 'honour'], duty: ['dety', 'duty'],
        sea: ['mor', 'sea'], river: ['avon', 'river'], market: ['marghas', 'market'], price: ['pris', 'price'], coin: ['diner', 'penny'], ship: ['gorhel', 'ship'], soldier: ['soudor', 'soldier'], war: ['bresel', 'war'], road: ['fordh', 'road'], town: ['tre', 'town'],
        come: ['dos', 'come'], go: ['mos', 'go'], give: ['ri', 'give'], want: ['mynnes', 'want'], speak: ['kewsel', 'speak'], keep: ['gwitha', 'keep'], see: ['gweles', 'see'], eat: ['dybri', 'eat'], remember: ['perthi kov', 'remember'], buy: ['prena', 'buy'], sell: ['gwertha', 'sell'],
        good: ['da', 'good'], bad: ['drog', 'bad'], long: ['hir', 'long'], old: ['koth', 'old'], new: ['nowydh', 'new'], strong: ['krev', 'strong'], honest: ['onest', 'honest'], hungry: ['nownek', 'hungry'],
        today: ['hedhyw', 'today'], tomorrow: ['a-vorow', 'tomorrow'], here: ['omma', 'here'], home: ['tre', 'home'],
      },
      greetings: [['Dydh da.', 'Good day.'], ['Dynnargh dhe\'n porth.', 'Welcome to the harbour.']], farewells: [['Dew genes.', 'God be with you.']], polite: [['Meur ras.', 'Thank you.'], ['Mar pleg.', 'Please.']],
      proverbs: [['An mortid a rann puptra.', 'The tide shares everything.'], ['Kylas a dhur bys vykken.', 'Slate lasts forever.']],
      cadence: 'brisk, practical, port talk; counts salvage and tides', idiom: ['the tide rule', 'the slate ports'],
    },
    climate: { zone: 'mild maritime coast', lat: 50, continentality: 0.15, maritime: 0.9, baseC: 11, ampC: 5, wet: 0.6, wind: 0.8, prevailing: 'west', elevation: 20 },
  },
  amber: {
    id: 'amber', name: 'the Amber Union', adj: 'Amber', capital: 'Bursztyn', towns: ['Bursztyn', 'Gintaras'], risen: true,
    names: { m: ['Zygmunt', 'Bogdan', 'Kazimierz', 'Wojciech', 'Tadeusz', 'Mieszko', 'Leszek'], f: ['Jadwiga', 'Wanda', 'Danuta', 'Bozena', 'Halina', 'Grazyna', 'Iwona'], last: ['Wisniewski', 'Zielinski', 'Kaminski', 'Lewandowski', 'Szymanski', 'Dabrowski', 'Wozniak'], order: 'given-family; surnames take -a for women' },
    titles: { envoy: 'Posel', ambassador: 'Ambasador', minister: 'Minister', head: 'Marshal of the Union', scholar: 'Uczeni', athlete: 'Mistrz', visitor: 'Gosc' },
    honorific: { m: 'Pan', f: 'Pani', formal: 'Pan / Pani' },
    culture: { currency: 'the amber zloty', government: 'the Union Sejm of amber-trading cities', ministries: ['the Amber Guild', 'the Sejm Chancery', 'the Forest Office'], customs: ['an amber bead is given to seal a bargain', 'guests are greeted with bread and salt'], dress: 'dark wool with amber buttons and guild chains', history: 'Forest and coast cities rich in amber, united by guild charters.', priorities: ['amber trade', 'guild rights', 'the forests'], values: { duty: 0.7, honesty: 0.75, faith: 0.7, thrift: 0.75, courage: 0.65, loyalty: 0.7, ambition: 0.65, empathy: 0.55 } },
    lang: {
      name: 'Bursztynski', endonym: 'jezyk bursztynski', family: 'west Slavic', order: 'SVO', adjBefore: true,
      orthography: 'Latin; sz, cz, rz, y, l-stroke written l', phonology: 'sz /ʃ/, cz /tʃ/, rz /ʐ/, penultimate stress',
      pron: { m: '', f: '', n: '', indef: '' }, neg: 'nie', q: 'Czy', and: 'i', to: 'do', in: 'w', of: 'z',
      pron_: { I: 'ja', you: 'pan', we: 'my', they: 'oni', my: 'moj', your: 'wasz' }, verb: { inf: 'c', past: 'l', polite: 'czy moze pan' }, plural: 'y',
      V: {
        greet: ['dzien dobry', 'good day'], farewell: ['do widzenia', 'until we see again'], please: ['prosze', 'please'], thanks: ['dziekuje', 'thank you'], yes: ['tak', 'yes'], no: ['nie', 'no'], welcome: ['witamy', 'welcome'],
        peace: ['pokoj', 'peace'], trade: ['handel', 'trade'], grain: ['zboze', 'grain'], border: ['granica', 'border'], bread: ['chleb', 'bread'], amber: ['bursztyn', 'amber'], forest: ['las', 'forest'], guild: ['cech', 'guild'], salt: ['sol', 'salt'],
        family: ['rodzina', 'family'], mother: ['matka', 'mother'], father: ['ojciec', 'father'], child: ['dziecko', 'child'], brother: ['brat', 'brother'],
        weather: ['pogoda', 'weather'], rain: ['deszcz', 'rain'], snow: ['snieg', 'snow'], wind: ['wiatr', 'wind'], sun: ['slonce', 'sun'], winter: ['zima', 'winter'], cold: ['zimny', 'cold'],
        law: ['prawo', 'law'], treaty: ['traktat', 'treaty'], council: ['sejm', 'sejm (council)'], house: ['dom', 'house'], guest: ['gosc', 'guest'], friend: ['przyjaciel', 'friend'], country: ['kraj', 'country'], honour: ['honor', 'honour'], duty: ['obowiazek', 'duty'],
        sea: ['morze', 'sea'], river: ['rzeka', 'river'], market: ['targ', 'market'], price: ['cena', 'price'], coin: ['zloty', 'zloty'], soldier: ['zolnierz', 'soldier'], war: ['wojna', 'war'], road: ['droga', 'road'], town: ['miasto', 'town'],
        come: ['przychodzi', 'come'], go: ['idzie', 'go'], give: ['daje', 'give'], want: ['chce', 'want'], speak: ['mowi', 'speak'], keep: ['trzyma', 'keep'], see: ['widzi', 'see'], eat: ['je', 'eat'], remember: ['pamieta', 'remember'], buy: ['kupuje', 'buy'], sell: ['sprzedaje', 'sell'],
        good: ['dobry', 'good'], bad: ['zly', 'bad'], long: ['dlugi', 'long'], old: ['stary', 'old'], new: ['nowy', 'new'], strong: ['silny', 'strong'], honest: ['uczciwy', 'honest'], hungry: ['glodny', 'hungry'],
        harvest: ['zniwa', 'harvest'], bread_salt: ['chleb i sol', 'bread and salt'], today: ['dzis', 'today'], tomorrow: ['jutro', 'tomorrow'], here: ['tutaj', 'here'], home: ['dom', 'home'],
      },
      greetings: [['Dzien dobry, panie.', 'Good day, sir.'], ['Witamy z chlebem i sola.', 'Welcome with bread and salt.']], farewells: [['Do widzenia.', 'Until we see again.']], polite: [['Dziekuje.', 'Thank you.'], ['Prosze.', 'Please.']],
      proverbs: [['Bursztyn pamieta morze.', 'Amber remembers the sea.'], ['Gosc w dom, chleb na stol.', 'A guest in the house, bread on the table.']],
      cadence: 'formal and guild-proud; titles used; bargains sealed with ceremony', idiom: ['bread and salt', 'the amber guild'],
    },
    climate: { zone: 'continental plain and coast', lat: 54, continentality: 0.7, maritime: 0.3, baseC: 7.5, ampC: 11.5, wet: 0.45, wind: 0.5, prevailing: 'west', elevation: 70 },
  },
  northwater: {
    id: 'northwater', name: 'the Northwater League', adj: 'Northwater', capital: 'Vesistö', towns: ['Vesistö', 'Pohjalahti'], risen: true,
    names: { m: ['Rasmus', 'Taavetti', 'Eemeli', 'Johannes', 'Leevi', 'Niilo'], f: ['Venla', 'Iida', 'Aliisa', 'Emmi', 'Selja', 'Miina'], last: ['Järvinen', 'Virtanen', 'Heikkinen', 'Laine', 'Ahonen', 'Pitkänen'], order: 'given-family' },
    titles: { envoy: 'Lähettiläs', ambassador: 'Suurlähettiläs', minister: 'Neuvosmies', head: 'Speaker of the Lakes', scholar: 'Maisteri', athlete: 'Voittaja', visitor: 'Vieras' },
    honorific: { m: 'Herra', f: 'Neiti', formal: 'Herra / Neiti' },
    culture: { currency: 'the lake mark', government: 'the League of Lake Towns, a speaker chosen each spring thaw', ministries: ['the Lake Tolls', 'the Timber Floats', 'the Thaw Court'], customs: ['the sauna comes before any negotiation', 'timber marks show whose logs float past'], dress: 'birch-bark trimmed coats, knitted caps', history: 'Lake towns that lived by timber floating and broke away to keep their own tolls.', priorities: ['lake tolls', 'timber', 'the spring thaw'], values: { duty: 0.7, honesty: 0.8, faith: 0.55, thrift: 0.8, courage: 0.6, loyalty: 0.7, ambition: 0.5, empathy: 0.55 } },
    lang: {
      name: 'Pohjavesi', endonym: 'pohjavesi', family: 'eastern Finnic', order: 'SVO', adjBefore: true, agglut: true,
      orthography: 'Latin; ä, ö, doubled vowels; no articles', phonology: 'vowel harmony, geminate consonants, first-syllable stress',
      pron: { m: '', f: '', n: '', indef: '' }, neg: 'ei', q: 'ko', and: 'ja', to: 'lle', in: 'ssa', of: 'n',
      pron_: { I: 'mä', you: 'te', we: 'myö', they: 'hyö', my: 'miun', your: 'teiän' }, verb: { inf: 'a', past: 'i', polite: '' }, plural: 't',
      V: {
        greet: ['terve', 'health (greeting)'], farewell: ['näkemiin', 'until seeing'], please: ['ole hyvä', 'please'], thanks: ['kiitos', 'thank you'], yes: ['joo', 'yes'], no: ['ei', 'no'], welcome: ['tervetuloa', 'welcome'],
        peace: ['rauha', 'peace'], trade: ['kauppa', 'trade'], grain: ['vilja', 'grain'], border: ['raja', 'border'], bread: ['leipä', 'bread'], lake: ['järvi', 'lake'], timber: ['tukki', 'log, timber'], sauna: ['sauna', 'sauna'], thaw: ['jäidenlähtö', 'thaw'],
        family: ['perhe', 'family'], mother: ['emo', 'mother'], father: ['isä', 'father'], child: ['laps', 'child'], brother: ['veikko', 'brother'],
        weather: ['sää', 'weather'], rain: ['vesisade', 'rain'], snow: ['lumi', 'snow'], wind: ['tuuli', 'wind'], sun: ['päivä', 'sun'], winter: ['talvi', 'winter'], cold: ['kylmä', 'cold'], ice: ['jää', 'ice'],
        law: ['laki', 'law'], treaty: ['sopimus', 'treaty'], council: ['liitto', 'league (council)'], house: ['talo', 'house'], guest: ['vieras', 'guest'], friend: ['kaveri', 'friend'], country: ['maa', 'country'], honour: ['kunnia', 'honour'], duty: ['velvollisuus', 'duty'],
        sea: ['meri', 'sea'], river: ['virta', 'river'], market: ['tori', 'market'], price: ['hinta', 'price'], coin: ['markka', 'mark'], soldier: ['sotamies', 'soldier'], war: ['sota', 'war'], road: ['tie', 'road'], town: ['kylä', 'town'],
        come: ['tul', 'come'], go: ['männ', 'go'], give: ['anta', 'give'], want: ['tahto', 'want'], speak: ['puhu', 'speak'], keep: ['pitä', 'keep'], see: ['näk', 'see'], eat: ['syö', 'eat'], remember: ['muista', 'remember'], buy: ['osta', 'buy'], sell: ['myy', 'sell'],
        good: ['hyvä', 'good'], bad: ['huono', 'bad'], long: ['pitkä', 'long'], old: ['vanha', 'old'], new: ['uus', 'new'], strong: ['vahva', 'strong'], honest: ['rehellinen', 'honest'], hungry: ['nälkänen', 'hungry'],
        today: ['tänään', 'today'], tomorrow: ['huomen', 'tomorrow'], here: ['tässä', 'here'], home: ['koti', 'home'],
      },
      greetings: [['Terve!', 'Health to you!'], ['Tervetuloa saunaan.', 'Welcome to the sauna.']], farewells: [['Näkemiin.', 'Until we meet again.']], polite: [['Kiitos.', 'Thank you.']],
      proverbs: [['Järvi ei unoha.', 'The lake does not forget.'], ['Tukit kulkee, tulli jää.', 'The logs pass, the toll remains.']],
      cadence: 'plain, dry humour, lake and timber talk', idiom: ['the spring thaw', 'the timber marks'],
    },
    climate: { zone: 'boreal lake country', lat: 62, continentality: 0.8, maritime: 0.15, baseC: 2.5, ampC: 14, wet: 0.5, wind: 0.35, prevailing: 'south', elevation: 120 },
  },
  verdant: {
    id: 'verdant', name: 'the Verdant Compact', adj: 'Verdant', capital: 'Zelengrad', towns: ['Zelengrad', 'Lipova'], risen: true,
    names: { m: ['Vlastimir', 'Milorad', 'Vukasin', 'Nemanja', 'Radomir', 'Svetozar'], f: ['Milica', 'Jelena', 'Vesna', 'Dragana', 'Zorica', 'Ljubica'], last: ['Jovanovic', 'Nikolic', 'Markovic', 'Stojanovic', 'Ilic', 'Pavlovic'], order: 'given-family' },
    titles: { envoy: 'Izaslanik', ambassador: 'Ambasador', minister: 'Ministar', head: 'Elder of the Compact', scholar: 'Ucenjak', athlete: 'Junak', visitor: 'Gost' },
    honorific: { m: 'Gospodin', f: 'Gospodja', formal: 'Gospodin / Gospodja' },
    culture: { currency: 'the green dinar', government: 'the Compact of orchard communes, elders chosen at harvest', ministries: ['the Orchard Communes', 'the Harvest Court', 'the River Mills'], customs: ['plum brandy is poured for a guest before talk', 'orchard boundaries are marked by old linden trees'], dress: 'embroidered green waistcoats, woven sashes', history: 'Orchard and mill communes that bound themselves together by harvest oath.', priorities: ['the harvest', 'the mills', 'commune rights'], values: { duty: 0.65, honesty: 0.7, faith: 0.65, thrift: 0.7, courage: 0.65, loyalty: 0.75, ambition: 0.5, empathy: 0.7 } },
    lang: {
      name: 'Zelenski', endonym: 'zelenski jezik', family: 'south Slavic', order: 'SVO', adjBefore: true,
      orthography: 'Latin; c, s, z with caron written c, s, z; dj written dj', phonology: 'clear vowels, rolled r, pitch accent',
      pron: { m: '', f: '', n: '', indef: '' }, neg: 'ne', q: 'Da li', and: 'i', to: 'do', in: 'u', of: 'od',
      pron_: { I: 'ja', you: 'vi', we: 'mi', they: 'oni', my: 'moj', your: 'vas' }, verb: { inf: 'ti', past: 'o', polite: '' }, plural: 'i',
      V: {
        greet: ['dobar dan', 'good day'], farewell: ['dovidjenja', 'until seeing'], please: ['molim', 'please'], thanks: ['hvala', 'thank you'], yes: ['da', 'yes'], no: ['ne', 'no'], welcome: ['dobrodosli', 'welcome'],
        peace: ['mir', 'peace'], trade: ['trgovina', 'trade'], grain: ['zito', 'grain'], border: ['granica', 'border'], bread: ['hleb', 'bread'], orchard: ['vocnjak', 'orchard'], plum: ['sljiva', 'plum'], harvest: ['zetva', 'harvest'], mill: ['mlin', 'mill'], linden: ['lipa', 'linden'],
        family: ['porodica', 'family'], mother: ['majka', 'mother'], father: ['otac', 'father'], child: ['dete', 'child'], brother: ['brat', 'brother'],
        weather: ['vreme', 'weather'], rain: ['kisa', 'rain'], snow: ['sneg', 'snow'], wind: ['vetar', 'wind'], sun: ['sunce', 'sun'], winter: ['zima', 'winter'], cold: ['hladan', 'cold'],
        law: ['zakon', 'law'], treaty: ['ugovor', 'treaty'], council: ['sabor', 'assembly'], house: ['kuca', 'house'], guest: ['gost', 'guest'], friend: ['prijatelj', 'friend'], country: ['zemlja', 'country'], honour: ['cast', 'honour'], duty: ['duznost', 'duty'],
        sea: ['more', 'sea'], river: ['reka', 'river'], market: ['pijaca', 'market'], price: ['cena', 'price'], coin: ['dinar', 'dinar'], soldier: ['vojnik', 'soldier'], war: ['rat', 'war'], road: ['put', 'road'], town: ['grad', 'town'],
        come: ['dolazi', 'come'], go: ['ide', 'go'], give: ['daje', 'give'], want: ['zeli', 'want'], speak: ['govori', 'speak'], keep: ['cuva', 'keep'], see: ['vidi', 'see'], eat: ['jede', 'eat'], remember: ['pamti', 'remember'], buy: ['kupuje', 'buy'], sell: ['prodaje', 'sell'],
        good: ['dobar', 'good'], bad: ['los', 'bad'], long: ['dug', 'long'], old: ['star', 'old'], new: ['nov', 'new'], strong: ['jak', 'strong'], honest: ['posten', 'honest'], hungry: ['gladan', 'hungry'],
        today: ['danas', 'today'], tomorrow: ['sutra', 'tomorrow'], here: ['ovde', 'here'], home: ['kuca', 'home'],
      },
      greetings: [['Dobar dan, gospodine.', 'Good day, sir.'], ['Dobrodosli u vocnjak.', 'Welcome to the orchard.']], farewells: [['Dovidjenja.', 'Until we meet again.']], polite: [['Hvala.', 'Thank you.'], ['Molim.', 'Please.']],
      proverbs: [['Lipa pamti granicu.', 'The linden remembers the boundary.'], ['Bez zetve nema sabora.', 'Without a harvest there is no assembly.']],
      cadence: 'hospitable, communal, harvest talk', idiom: ['the harvest oath', 'the linden boundary'],
    },
    climate: { zone: 'temperate orchard hills', lat: 44, continentality: 0.6, maritime: 0.2, baseC: 11.5, ampC: 11, wet: 0.48, wind: 0.35, prevailing: 'north-west', elevation: 300 },
  },
  iron: {
    id: 'iron', name: 'the Iron Cantons', adj: 'Cantonal', capital: 'Eisenbruck', towns: ['Eisenbruck', 'Stahlberg'], risen: true,
    names: { m: ['Konrad', 'Xaver', 'Hartmut', 'Siegfried', 'Eberhard', 'Wendelin'], f: ['Gertrud', 'Liesel', 'Walburga', 'Kunigunde', 'Adelheid', 'Roswitha'], last: ['Huber', 'Egger', 'Gruber', 'Steiner', 'Moser', 'Leitner'], order: 'given-family' },
    titles: { envoy: 'Gesandter', ambassador: 'Botschafter', minister: 'Ratsherr', head: 'Landammann of the Cantons', scholar: 'Gelehrter', athlete: 'Meister', visitor: 'Gast' },
    honorific: { m: 'Herr', f: 'Frau', formal: 'Herr / Frau' },
    culture: { currency: 'the canton thaler', government: 'the Cantonal Assembly of forge towns', ministries: ['the Forge Guilds', 'the Ore Office', 'the Pass Wardens'], customs: ['a handshake over the anvil seals a contract', 'passes are kept open by each canton in turn'], dress: 'leather aprons over grey wool, iron guild badges', history: 'Forge towns in high passes that broke away to hold their ore and their passes.', priorities: ['ore and iron', 'the passes', 'cantonal autonomy'], values: { duty: 0.8, honesty: 0.8, faith: 0.6, thrift: 0.85, courage: 0.75, loyalty: 0.7, ambition: 0.55, empathy: 0.45 } },
    lang: {
      name: 'Kantondeutsch', endonym: 'Kantontitsch', family: 'alpine Germanic', order: 'V2', adjBefore: true,
      orthography: 'Latin; nouns capitalised; sch, tz', phonology: 'sch /ʃ/, ch /x/, final devoicing',
      pron: { m: 'der', f: 'die', n: 'das', indef: 'ein' }, neg: 'nicht', q: '', and: 'und', to: 'nach', in: 'in', of: 'von',
      pron_: { I: 'ich', you: 'Ihr', we: 'wir', they: 'sie', my: 'mein', your: 'Euer' }, verb: { inf: 'en', past: 'te', polite: 'wollt Ihr' }, plural: 'e',
      V: {
        greet: ['Gruess Gott', 'God greet you'], farewell: ['Lebt wohl', 'live well'], please: ['bitte', 'please'], thanks: ['danke', 'thank you'], yes: ['ja', 'yes'], no: ['nein', 'no'], welcome: ['willkommen', 'welcome'],
        peace: ['Frieden', 'peace'], trade: ['Handel', 'trade'], grain: ['Korn', 'grain'], border: ['Grenze', 'border'], bread: ['Brot', 'bread'], iron: ['Eisen', 'iron'], forge: ['Schmiede', 'forge'], anvil: ['Amboss', 'anvil'], ore: ['Erz', 'ore'], pass: ['Pass', 'mountain pass'],
        family: ['Familie', 'family'], mother: ['Mutter', 'mother'], father: ['Vater', 'father'], child: ['Kind', 'child'], brother: ['Bruder', 'brother'],
        weather: ['Wetter', 'weather'], rain: ['Regen', 'rain'], snow: ['Schnee', 'snow'], wind: ['Wind', 'wind'], sun: ['Sonne', 'sun'], winter: ['Winter', 'winter'], cold: ['kalt', 'cold'],
        law: ['Gesetz', 'law'], treaty: ['Vertrag', 'treaty'], council: ['Rat', 'council'], house: ['Haus', 'house'], guest: ['Gast', 'guest'], friend: ['Freund', 'friend'], country: ['Land', 'country'], honour: ['Ehre', 'honour'], duty: ['Pflicht', 'duty'],
        sea: ['Meer', 'sea'], river: ['Fluss', 'river'], market: ['Markt', 'market'], price: ['Preis', 'price'], coin: ['Taler', 'thaler'], soldier: ['Soldat', 'soldier'], war: ['Krieg', 'war'], road: ['Weg', 'road'], town: ['Stadt', 'town'], mountain: ['Berg', 'mountain'],
        come: ['komm', 'come'], go: ['geh', 'go'], give: ['geb', 'give'], want: ['woll', 'want'], speak: ['sprech', 'speak'], keep: ['halt', 'keep'], see: ['seh', 'see'], eat: ['ess', 'eat'], remember: ['erinner', 'remember'], buy: ['kauf', 'buy'], sell: ['verkauf', 'sell'],
        good: ['gut', 'good'], bad: ['schlecht', 'bad'], long: ['lang', 'long'], old: ['alt', 'old'], new: ['neu', 'new'], strong: ['stark', 'strong'], honest: ['ehrlich', 'honest'], hungry: ['hungrig', 'hungry'],
        today: ['heute', 'today'], tomorrow: ['morgen', 'tomorrow'], here: ['hier', 'here'], home: ['daheim', 'home'],
      },
      greetings: [['Gruess Gott.', 'God greet you.'], ['Willkommen am Amboss.', 'Welcome at the anvil.']], farewells: [['Lebt wohl.', 'Live well.']], polite: [['Danke, Herr.', 'Thank you, sir.'], ['Bitte.', 'Please.']],
      proverbs: [['Eisen wird am Amboss ehrlich.', 'Iron becomes honest on the anvil.'], ['Wer den Pass haelt, haelt das Land.', 'Who holds the pass holds the land.']],
      cadence: 'blunt, orderly, contract-minded', idiom: ['the anvil handshake', 'the passes'],
    },
    climate: { zone: 'alpine mountain', lat: 47, continentality: 0.6, maritime: 0.1, baseC: 5, ampC: 10, wet: 0.55, wind: 0.45, prevailing: 'west', elevation: 1400 },
  },
  lantern: {
    id: 'lantern', name: 'the Lantern Republic', adj: 'Lantern', capital: 'Lucerna', towns: ['Lucerna', 'Fanal'], risen: true,
    names: { m: ['Iancu', 'Serban', 'Mircea', 'Razvan', 'Vlad', 'Doru'], f: ['Ioana', 'Ruxandra', 'Sanziana', 'Doina', 'Anca', 'Ileana'], last: ['Popescu', 'Ionescu', 'Dumitrescu', 'Stanescu', 'Georgescu', 'Marinescu'], order: 'given-family' },
    titles: { envoy: 'Trimis', ambassador: 'Ambasador', minister: 'Ministru', head: 'First Lantern', scholar: 'Carturar', athlete: 'Campion', visitor: 'Oaspete' },
    honorific: { m: 'Domnule', f: 'Doamna', formal: 'Domnule / Doamna' },
    culture: { currency: 'the lantern leu', government: 'the Lantern Assembly, lit by the city\'s scholars', ministries: ['the Academies', 'the Lighthouse Board', 'the Print Houses'], customs: ['a lamp is lit for a guest at the door', 'scholars debate in public squares'], dress: 'dark coats with brass lamp-pins, scholar\'s caps', history: 'A republic of academies and lighthouses that prizes learning and public debate.', priorities: ['the academies', 'science', 'free debate'], values: { duty: 0.65, honesty: 0.8, faith: 0.45, thrift: 0.6, courage: 0.55, loyalty: 0.6, ambition: 0.75, empathy: 0.65 } },
    lang: {
      name: 'Lucerneasca', endonym: 'limba lucerneasca', family: 'eastern Romance', order: 'SVO', adjBefore: false,
      orthography: 'Latin; a, i, s, t with diacritics written plain; suffixed article -ul/-a', phonology: 'a /ə/, clear l, final -u often whispered',
      pron: { m: 'un', f: 'o', n: 'un', indef: 'un' }, def: { m: 'ul', f: 'a', n: 'ul' }, neg: 'nu', q: '', and: 'si', to: 'la', in: 'in', of: 'de',
      pron_: { I: 'eu', you: 'dumneavoastra', we: 'noi', they: 'ei', my: 'meu', your: 'vostru' }, verb: { inf: 'a', past: 'at', polite: '' }, plural: 'uri',
      V: {
        greet: ['buna ziua', 'good day'], farewell: ['la revedere', 'until seeing again'], please: ['va rog', 'please'], thanks: ['multumesc', 'thank you'], yes: ['da', 'yes'], no: ['nu', 'no'], welcome: ['bine ati venit', 'welcome'],
        peace: ['pace', 'peace'], trade: ['comert', 'trade'], grain: ['grau', 'grain'], border: ['hotar', 'border'], bread: ['paine', 'bread'], lantern: ['felinar', 'lantern'], light: ['lumina', 'light'], book: ['carte', 'book'], school: ['scoala', 'school'], lamp: ['lampa', 'lamp'],
        family: ['familie', 'family'], mother: ['mama', 'mother'], father: ['tata', 'father'], child: ['copil', 'child'], brother: ['frate', 'brother'],
        weather: ['vreme', 'weather'], rain: ['ploaie', 'rain'], snow: ['zapada', 'snow'], wind: ['vant', 'wind'], sun: ['soare', 'sun'], winter: ['iarna', 'winter'], cold: ['rece', 'cold'],
        law: ['lege', 'law'], treaty: ['tratat', 'treaty'], council: ['sfat', 'council'], house: ['casa', 'house'], guest: ['oaspete', 'guest'], friend: ['prieten', 'friend'], country: ['tara', 'country'], honour: ['onoare', 'honour'], duty: ['datorie', 'duty'],
        sea: ['mare', 'sea'], river: ['rau', 'river'], market: ['targ', 'market'], price: ['pret', 'price'], coin: ['leu', 'leu'], soldier: ['soldat', 'soldier'], war: ['razboi', 'war'], road: ['drum', 'road'], town: ['oras', 'town'],
        come: ['veni', 'come'], go: ['merge', 'go'], give: ['da', 'give'], want: ['vrea', 'want'], speak: ['vorbi', 'speak'], keep: ['tine', 'keep'], see: ['vedea', 'see'], eat: ['manca', 'eat'], remember: ['tine minte', 'remember'], buy: ['cumpara', 'buy'], sell: ['vinde', 'sell'], learn: ['invata', 'learn'],
        good: ['bun', 'good'], bad: ['rau', 'bad'], long: ['lung', 'long'], old: ['vechi', 'old'], new: ['nou', 'new'], strong: ['puternic', 'strong'], honest: ['cinstit', 'honest'], hungry: ['flamand', 'hungry'],
        today: ['azi', 'today'], tomorrow: ['maine', 'tomorrow'], here: ['aici', 'here'], home: ['acasa', 'home'],
      },
      greetings: [['Buna ziua.', 'Good day.'], ['Bine ati venit la lumina.', 'Welcome to the light.']], farewells: [['La revedere.', 'Until we meet again.']], polite: [['Multumesc.', 'Thank you.'], ['Va rog.', 'Please.']],
      proverbs: [['Un felinar aprins lumineaza doua case.', 'One lit lantern lights two houses.'], ['Cartea e lampa mintii.', 'The book is the lamp of the mind.']],
      cadence: 'articulate, curious, fond of debate and questions', idiom: ['the lantern', 'the academies'],
    },
    climate: { zone: 'temperate lowland', lat: 45, continentality: 0.65, maritime: 0.25, baseC: 10.5, ampC: 12, wet: 0.42, wind: 0.4, prevailing: 'east', elevation: 80 },
  },
  copper: {
    id: 'copper', name: 'the Copper Dominion', adj: 'Copper', capital: 'Bakir', towns: ['Bakir', 'Maden'], risen: true,
    names: { m: ['Emre', 'Baris', 'Kaan', 'Tolga', 'Cem', 'Ozan'], f: ['Selin', 'Deniz', 'Ebru', 'Aylin', 'Burcu', 'Pinar'], last: ['Yilmaz', 'Demir', 'Kaya', 'Celik', 'Aydin', 'Arslan'], order: 'given-family' },
    titles: { envoy: 'Elci', ambassador: 'Buyukelci', minister: 'Vezir', head: 'Dominion Bey', scholar: 'Bilgin', athlete: 'Sampiyon', visitor: 'Misafir' },
    honorific: { m: 'Bey', f: 'Hanim', formal: 'Bey after the given name; Hanim after the given name' },
    culture: { currency: 'the copper kurus', government: 'the Dominion Council of mine-owners and smelters, under the Dominion Bey', ministries: ['the Mines', 'the Smelter Guild', 'the Caravan Office'], customs: ['tea is offered in small glasses before business', 'copper seals stamp every contract'], dress: 'copper-red kaftans over dark trousers, felt caps', history: 'A mining dominion of caravan roads that broke away to keep its copper.', priorities: ['the mines', 'caravan trade', 'smelting'], values: { duty: 0.7, honesty: 0.7, faith: 0.65, thrift: 0.75, courage: 0.7, loyalty: 0.7, ambition: 0.7, empathy: 0.5 } },
    lang: {
      name: 'Bakirce', endonym: 'Bakirce', family: 'Turkic', order: 'SOV', adjBefore: true, agglut: true,
      orthography: 'Latin; c, s, g with marks written plain; suffixes chained', phonology: 'vowel harmony, c /dʒ/, s /ʃ/',
      pron: { m: '', f: '', n: '', indef: 'bir' }, neg: 'degil', q: 'mi', and: 've', to: 'e', in: 'de', of: 'in',
      pron_: { I: 'ben', you: 'siz', we: 'biz', they: 'onlar', my: 'benim', your: 'sizin' }, verb: { inf: 'mak', past: 'di', polite: '' }, plural: 'lar',
      V: {
        greet: ['merhaba', 'hello'], farewell: ['hosca kalin', 'stay well'], please: ['lutfen', 'please'], thanks: ['tesekkurler', 'thank you'], yes: ['evet', 'yes'], no: ['hayir', 'no'], welcome: ['hos geldiniz', 'welcome'],
        peace: ['baris', 'peace'], trade: ['ticaret', 'trade'], grain: ['bugday', 'grain'], border: ['sinir', 'border'], bread: ['ekmek', 'bread'], copper: ['bakir', 'copper'], mine: ['maden', 'mine'], tea: ['cay', 'tea'], caravan: ['kervan', 'caravan'], smelter: ['dokumhane', 'smelter'],
        family: ['aile', 'family'], mother: ['anne', 'mother'], father: ['baba', 'father'], child: ['cocuk', 'child'], brother: ['kardes', 'brother'],
        weather: ['hava', 'weather'], rain: ['yagmur', 'rain'], snow: ['kar', 'snow'], wind: ['ruzgar', 'wind'], sun: ['gunes', 'sun'], winter: ['kis', 'winter'], cold: ['soguk', 'cold'],
        law: ['kanun', 'law'], treaty: ['antlasma', 'treaty'], council: ['divan', 'council'], house: ['ev', 'house'], guest: ['misafir', 'guest'], friend: ['dost', 'friend'], country: ['ulke', 'country'], honour: ['seref', 'honour'], duty: ['gorev', 'duty'],
        sea: ['deniz', 'sea'], river: ['nehir', 'river'], market: ['pazar', 'market'], price: ['fiyat', 'price'], coin: ['kurus', 'kurus'], soldier: ['asker', 'soldier'], war: ['savas', 'war'], road: ['yol', 'road'], town: ['sehir', 'town'], mountain: ['dag', 'mountain'],
        come: ['gel', 'come'], go: ['git', 'go'], give: ['ver', 'give'], want: ['iste', 'want'], speak: ['konus', 'speak'], keep: ['tut', 'keep'], see: ['gor', 'see'], eat: ['ye', 'eat'], remember: ['hatirla', 'remember'], buy: ['al', 'buy'], sell: ['sat', 'sell'],
        good: ['iyi', 'good'], bad: ['kotu', 'bad'], long: ['uzun', 'long'], old: ['eski', 'old'], new: ['yeni', 'new'], strong: ['guclu', 'strong'], honest: ['durust', 'honest'], hungry: ['ac', 'hungry'],
        today: ['bugun', 'today'], tomorrow: ['yarin', 'tomorrow'], here: ['burada', 'here'], home: ['ev', 'home'],
      },
      greetings: [['Merhaba.', 'Hello.'], ['Hos geldiniz.', 'Welcome.']], farewells: [['Hosca kalin.', 'Stay well.']], polite: [['Tesekkurler.', 'Thank you.'], ['Bir cay, lutfen.', 'A tea, please.']],
      proverbs: [['Bakir pas tutmaz.', 'Copper does not rust (a true bargain lasts).'], ['Misafir bereket getirir.', 'A guest brings blessing.']],
      cadence: 'courteous and deliberate, tea offered, titles after names', idiom: ['the copper seal', 'the caravan roads'],
    },
    climate: { zone: 'continental highland steppe', lat: 39, continentality: 0.9, maritime: 0.05, baseC: 11, ampC: 13, wet: 0.25, wind: 0.5, prevailing: 'north', elevation: 1100 },
  },
  tidewater: {
    id: 'tidewater', name: 'the Tidewater Federation', adj: 'Tidewater', capital: 'Marisma', towns: ['Marisma', 'Salinas'], risen: true,
    names: { m: ['Joaquim', 'Duarte', 'Afonso', 'Goncalo', 'Tiago', 'Vasco'], f: ['Madalena', 'Leonor', 'Catarina', 'Gracinda', 'Beatriz', 'Filipa'], last: ['Almeida', 'Carvalho', 'Pereira', 'Ribeiro', 'Teixeira', 'Moreira'], order: 'given-family (often two family names)' },
    titles: { envoy: 'Enviado', ambassador: 'Embaixador', minister: 'Ministro', head: 'President of the Federation', scholar: 'Letrado', athlete: 'Campeao', visitor: 'Visitante' },
    honorific: { m: 'Senhor', f: 'Senhora', formal: 'Senhor / Senhora' },
    culture: { currency: 'the tide escudo', government: 'the Federal Assembly of estuary towns', ministries: ['the Salt Pans', 'the Estuary Pilots', 'the Rice Fields'], customs: ['salt is sprinkled on the threshold for a guest', 'pilots guide every foreign ship up the estuary'], dress: 'white linen, navy jackets, pilot\'s caps', history: 'Estuary towns of salt pans and rice fields federated around their pilots.', priorities: ['the estuary', 'salt and rice', 'pilotage'], values: { duty: 0.65, honesty: 0.75, faith: 0.6, thrift: 0.7, courage: 0.6, loyalty: 0.7, ambition: 0.6, empathy: 0.65 } },
    lang: {
      name: 'Mares', endonym: 'o mares', family: 'western Romance', order: 'SVO', adjBefore: false,
      orthography: 'Latin; nh, lh, nasal -ao', phonology: 'nh /ɲ/, lh /ʎ/, reduced unstressed vowels',
      pron: { m: 'o', f: 'a', n: 'o', indef: 'um' }, neg: 'nao', q: '', and: 'e', to: 'a', in: 'em', of: 'de',
      pron_: { I: 'eu', you: 'o senhor', we: 'nos', they: 'eles', my: 'meu', your: 'seu' }, verb: { inf: 'r', past: 'va', polite: '' }, plural: 's',
      V: {
        greet: ['bom dia', 'good day'], farewell: ['adeus', 'farewell'], please: ['por favor', 'please'], thanks: ['obrigado', 'thank you'], yes: ['sim', 'yes'], no: ['nao', 'no'], welcome: ['bem-vindo', 'welcome'],
        peace: ['paz', 'peace'], trade: ['comercio', 'trade'], grain: ['grao', 'grain'], border: ['fronteira', 'border'], bread: ['pao', 'bread'], salt: ['sal', 'salt'], estuary: ['estuario', 'estuary'], pilot: ['piloto', 'pilot'], rice: ['arroz', 'rice'], tide: ['mare', 'tide'],
        family: ['familia', 'family'], mother: ['mae', 'mother'], father: ['pai', 'father'], child: ['crianca', 'child'], brother: ['irmao', 'brother'],
        weather: ['tempo', 'weather'], rain: ['chuva', 'rain'], snow: ['neve', 'snow'], wind: ['vento', 'wind'], sun: ['sol', 'sun'], winter: ['inverno', 'winter'], cold: ['frio', 'cold'], fog: ['nevoeiro', 'fog'],
        law: ['lei', 'law'], treaty: ['tratado', 'treaty'], council: ['assembleia', 'assembly'], house: ['casa', 'house'], guest: ['hospede', 'guest'], friend: ['amigo', 'friend'], country: ['pais', 'country'], honour: ['honra', 'honour'], duty: ['dever', 'duty'],
        sea: ['mar', 'sea'], river: ['rio', 'river'], market: ['mercado', 'market'], price: ['preco', 'price'], coin: ['escudo', 'escudo'], ship: ['navio', 'ship'], soldier: ['soldado', 'soldier'], war: ['guerra', 'war'], road: ['estrada', 'road'], town: ['vila', 'town'],
        come: ['vem', 'come'], go: ['vai', 'go'], give: ['da', 'give'], want: ['quer', 'want'], speak: ['fala', 'speak'], keep: ['guarda', 'keep'], see: ['ve', 'see'], eat: ['come', 'eat'], remember: ['lembra', 'remember'], buy: ['compra', 'buy'], sell: ['vende', 'sell'],
        good: ['bom', 'good'], bad: ['mau', 'bad'], long: ['longo', 'long'], old: ['velho', 'old'], new: ['novo', 'new'], strong: ['forte', 'strong'], honest: ['honesto', 'honest'], hungry: ['faminto', 'hungry'],
        today: ['hoje', 'today'], tomorrow: ['amanha', 'tomorrow'], here: ['aqui', 'here'], home: ['casa', 'home'],
      },
      greetings: [['Bom dia, senhor.', 'Good day, sir.'], ['Bem-vindo ao estuario.', 'Welcome to the estuary.']], farewells: [['Adeus.', 'Farewell.']], polite: [['Obrigado.', 'Thank you.'], ['Por favor.', 'Please.']],
      proverbs: [['A mare nao espera por ninguem.', 'The tide waits for no one.'], ['Sal na soleira, sorte na casa.', 'Salt on the threshold, luck in the house.']],
      cadence: 'gentle and courteous, estuary and tide talk', idiom: ['the pilots', 'the salt pans'],
    },
    climate: { zone: 'warm maritime estuary', lat: 38, continentality: 0.2, maritime: 0.85, baseC: 16.5, ampC: 6, wet: 0.45, wind: 0.6, prevailing: 'north-west', elevation: 10 },
  },
});

export const FOUNDING = ['reach', 'marches', 'horn', 'pale', 'rift', 'isles'];
export const ALL_IDS = Object.keys(NATIONS);

// resolve a nation id, a realm key, a geopolitics id ('new3' via G) or a nation name
export function nationIdOf(x, G = null) {
  if (!x) return null;
  if (typeof x === 'object') { const rk = x.nationId || x.realm || x.p?.realm || realmOf(x.p || x); if (rk && NATIONS[rk]) return rk; if (x.from || x.name) return nationIdOf(x.from || x.name, G); return null; }
  const s = String(x);
  if (NATIONS[s]) return s;
  if (RISEN[s]) return RISEN[s];
  const low = s.toLowerCase().replace(/^the /, '');
  for (const n of Object.values(NATIONS)) if (n.name.toLowerCase().replace(/^the /, '') === low) return n.id;
  for (const [nm, id] of Object.entries(RISEN)) if (nm.toLowerCase().replace(/^the /, '') === low) return id;
  const gn = G?.career?.s?.geo?.n?.[s]; if (gn?.name) return nationIdOf(gn.name);
  return null;
}

// ================================================================== names
const ROLE_TITLE = { envoy: 'envoy', ambassador: 'ambassador', delegate: 'envoy', minister: 'minister', scholar: 'scholar', student: 'scholar', athlete: 'athlete', soldier: 'soldier', visitor: 'visitor', tourist: 'visitor', trader: 'visitor', head: 'head' };

// a foreign person's name in their own nation's convention
export function generateName(nationId, o = {}) {
  const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null;
  const r = o.rng || rngOf('fn:name:' + N.id + ':' + (o.seed ?? Math.floor(Math.random() * 1e9)));
  const fem = o.fem ?? r() < 0.5;
  const given = pick(r, fem ? N.names.f : N.names.m);
  let family = pick(r, N.names.last);
  if (N.id === 'amber' && fem && /ski$/.test(family)) family = family.replace(/ski$/, 'ska');
  if (N.id === 'tidewater' && r() < 0.4) { const f2 = pick(r, N.names.last); if (f2 !== family) family = family + ' ' + f2; }
  let patronymic = null;
  if (N.names.patronymic && o.formal) patronymic = N.names.patronymic[fem ? 'f' : 'm'] + ' ' + pick(r, N.names.m);
  const name = patronymic && N.id !== 'rift' ? given + ' ' + patronymic + ' ' + family : given + ' ' + family;
  return { given, family, patronymic, fem, name, full: patronymic && N.id === 'rift' ? name + ', ' + patronymic : name, order: N.names.order };
}

export function titleFor(nationId, role = 'visitor', o = {}) {
  const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null;
  const k = ROLE_TITLE[role] || 'visitor';
  const native = N.titles[k] || N.titles.visitor;
  const hon = N.honorific[o.fem ? 'f' : 'm'];
  return { role: k, native, english: cap(N.name) + ' ' + (k === 'visitor' ? 'visitor' : k), honorific: hon, style: N.honorific.formal };
}

// ================================================================== language: compositional native sentences
const PRONS = new Set(['I', 'you', 'we', 'they']);

function word(L, c) { const v = L.V[c]; return v ? v[0] : c; }
function glossOf(L, c) { const v = L.V[c]; return v ? v[1].replace(/ \(.*\)$/, '') : c; }

// inflect a verb for the language's own morphology; person: 1s, 2, 1p, 3
function verbForm(L, stem, tense, person) {
  const s = word(L, stem);
  switch (L.name) {
    case 'Riiksk': return tense === 'past' ? s + 'de' : person === '1s' ? s : s + 'e';
    case 'Marchese': return tense === 'past' ? s + (person === '1s' ? 'avo' : 'ava') : person === '1s' ? s + 'o' : person === '1p' ? s + 'emo' : s + 'a';
    case 'Safati': {
      if (tense === 'past') return ({ '1s': s + 'tu', '2': s + 'ta', '1p': s + 'na', '3': s })[person];
      return ({ '1s': 'a' + s, '2': 'ta' + s, '1p': 'na' + s, '3': 'ya' + s })[person];
    }
    case 'Vaalei': case 'Pohjavesi': return (tense === 'past' ? s + 'i' : s) + ({ '1s': 'n', '2': 'tte', '1p': 'mme', '3': 'vat' })[person];
    case 'Riftmål': return tense === 'past' ? s + 'a' : s + (/(m|l|r|å)$/.test(s) ? '' : 'er');
    case 'Gàidhlig an t-Salainn': if (tense === 'question') return /^f/.test(s) ? 'fh' + s.slice(1) : s.replace(/^([bcdgmpst])/, '$1h');
      return tense === 'past' ? (/^[aeiouàèìòù]/i.test(s) ? 'dh\'' + s : /^f/.test(s) ? 'dh\'fh' + s.slice(1) : s.replace(/^([bcdgmpst])/, '$1h')) : s + 'aidh';
    case 'Kernewek': return tense === 'past' ? s + 'as' : s;
    case 'Bursztynski': return tense === 'past' ? s.replace(/i$/, '') + ({ '1s': 'lem', '2': 'l', '1p': 'lismy', '3': 'l' })[person] : s.replace(/i$/, '') + ({ '1s': 'e', '2': 'i', '1p': 'imy', '3': 'i' })[person];
    case 'Zelenski': return tense === 'past' ? s.replace(/i$/, '') + ({ '1s': 'o sam', '2': 'li ste', '1p': 'li smo', '3': 'o je' })[person] : s.replace(/i$/, '') + ({ '1s': 'im', '2': 'ite', '1p': 'imo', '3': 'i' })[person];
    case 'Kantondeutsch': if (s === 'woll') return tense === 'past' ? 'wollte' : ({ '1s': 'will', '2': 'wollt', '1p': 'wollen', '3': 'will' })[person]; return tense === 'past' ? s + 'te' : s + ({ '1s': 'e', '2': 't', '1p': 'en', '3': 't' })[person];
    case 'Lucerneasca': { const irr = { vrea: { '1s': 'vreau', '2': 'vreti', '1p': 'vrem', '3': 'vrea' }, vedea: { '1s': 'vad', '2': 'vedeti', '1p': 'vedem', '3': 'vede' }, da: { '1s': 'dau', '2': 'dati', '1p': 'dam', '3': 'da' } }[s]; if (tense !== 'past' && irr) return irr[person]; }
      if (tense === 'past') return 'am ' + s + 't';
      if (/ea$/.test(s)) return s.slice(0, -2) + ({ '1s': 'ed', '2': 'edeti', '1p': 'edem', '3': 'ede' })[person];
      if (/e$/.test(s)) return s.slice(0, -1) + ({ '1s': '', '2': 'i', '1p': 'em', '3': 'e' })[person];
      return s.replace(/i$/, '') + ({ '1s': 'esc', '2': 'iti', '1p': 'im', '3': 'este' })[person];
    case 'Bakirce': return s + (tense === 'past' ? 'di' : '') + ({ '1s': tense === 'past' ? 'm' : 'erim', '2': tense === 'past' ? 'niz' : 'ersiniz', '1p': tense === 'past' ? 'k' : 'eriz', '3': tense === 'past' ? '' : 'er' })[person];
    case 'Mares': return tense === 'past' ? s.replace(/.$/, '') + ({ '1s': 'ei', '2': 'ou', '1p': 'amos', '3': 'ou' })[person] : ({ querer: { '1s': 'quero', '2': 'quer', '1p': 'queremos', '3': 'quer' }, ver: { '1s': 'vejo', '2': 've', '1p': 'vemos', '3': 've' }, vir: { '1s': 'venho', '2': 'vem', '1p': 'vimos', '3': 'vem' }, dar: { '1s': 'dou', '2': 'da', '1p': 'damos', '3': 'da' } }[{ quer: 'querer', ve: 'ver', vem: 'vir', da: 'dar' }[s] || s]?.[person]) ?? s.replace(/.$/, '') + ({ '1s': 'o', '2': 'a', '1p': 'amos', '3': 'a' })[person];
    default: return s;
  }
}

const personOf = (subj) => (subj === 'I' ? '1s' : subj === 'we' ? '1p' : subj === 'you' ? '2' : '3');
const EN_PAST = { come: 'came', go: 'went', give: 'gave', want: 'wanted', speak: 'spoke', keep: 'kept', see: 'saw', eat: 'ate', remember: 'remembered', buy: 'bought', sell: 'sold', sit: 'sat', drink: 'drank', wait: 'waited', sail: 'sailed', learn: 'learned' };
const en3 = (v) => (/(s|sh|ch|o|x)$/.test(v) ? v + 'es' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ies' : v + 's');

// a noun phrase: { n: concept, adj?, def? }
const MASS = new Set(['peace', 'trade', 'grain', 'bread', 'rain', 'snow', 'wind', 'sun', 'cold', 'weather', 'law', 'honour', 'duty', 'iron', 'gold', 'salt', 'amber', 'copper', 'timber', 'rice', 'coffee', 'tea', 'heat', 'ice', 'silence', 'patience', 'war', 'home', 'today', 'winter']);
function np(L, p) {
  if (typeof p === 'string') { if (PRONS.has(p)) return { t: L.pron_[p], g: p.toLowerCase(), pron: true }; p = { n: p }; }
  const noun = word(L, p.n), ng = glossOf(L, p.n);
  const A = p.adj ? word(L, p.adj) : '';
  let t;
  if (L.def && p.def) {
    t = L.adjBefore && A ? A + ' ' + noun + L.def.m : noun + L.def.m + (A ? ' ' + A : '');
  } else {
    let core = noun;
    if (A) core = L.adjBefore ? A + ' ' + noun : noun + ' ' + A;
    let art = p.def ? L.pron.m : p.def === false && !(MASS.has(p.n) && !A) ? L.pron.indef : '';
    if (art && core.split(' ')[0].toLowerCase().startsWith(art.toLowerCase().replace(/-$/, ''))) art = '';
    t = art ? (art.endsWith('-') ? art + core : art + ' ' + core) : core;
  }
  const head = A ? glossOf(L, p.adj) : ng;
  const artEn = p.def ? 'the ' : p.def === false && !(MASS.has(p.n) && !A) ? (/^[aeiou]/i.test(head) ? 'an ' : 'a ') : '';
  const g = artEn + (A ? glossOf(L, p.adj) + ' ' : '') + ng;
  return { t, g, pron: false };
}

// Compose a native sentence from meaning.
// spec: { subj: 'I'|'you'|'we'|'they'|{n,adj,def}, verb, obj?, adv?: concept, neg?, tense?: 'past', question? }
// returns { native, gloss, english, lang, order }
export function say(nationId, spec = {}) {
  const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null;
  const L = N.lang, tense = spec.tense === 'past' ? 'past' : 'present';
  const subjC = spec.subj || 'I';
  const subjPron = typeof subjC === 'string' && PRONS.has(subjC);
  const person = subjPron ? personOf(subjC) : subjC === 'they' ? '3' : '3';
  const S = np(L, subjC), O = spec.obj != null ? np(L, spec.obj) : null, ADV = spec.adv ? { t: word(L, spec.adv), g: glossOf(L, spec.adv) } : null;
  const V = { t: verbForm(L, spec.verb || 'speak', spec.question && L.name === 'Gàidhlig an t-Salainn' ? 'question' : tense, person), g: (spec.verb || 'speak').toUpperCase() + (tense === 'past' ? '.PAST' : '') };
  const neg = spec.neg ? L.neg : '';
  let toks, gtoks;
  const finnic = L.name === 'Vaalei' || L.name === 'Pohjavesi';
  const negStem = finnic && spec.neg ? { t: word(L, spec.verb || 'speak'), g: V.g } : V;
  switch (L.order) {
    case 'SOV': if (L.name === 'Bakirce' && spec.neg) { toks = [S.t, O?.t, ADV?.t, word(L, spec.verb || 'speak') + 'mez']; } else toks = [S.t, O?.t, ADV?.t, finnic ? neg : neg, (finnic ? negStem : V).t]; gtoks = [S.g, O?.g, ADV?.g, neg && 'not', V.g]; break;
    case 'VSO': toks = [neg, V.t, S.t, O?.t, ADV?.t]; gtoks = [neg && 'not', V.g, S.g, O?.g, ADV?.g]; break;
    case 'V2': toks = spec.question ? [V.t, S.t, neg, O?.t, ADV?.t] : [S.t, V.t, neg, O?.t, ADV?.t]; gtoks = [S.g, V.g, neg && 'not', O?.g, ADV?.g]; break;
    default: toks = finnic ? [S.t, neg, negStem.t, O?.t, ADV?.t] : [S.t, neg, V.t, O?.t, ADV?.t]; gtoks = [S.g, neg && 'not', V.g, O?.g, ADV?.g];
  }
  if (spec.question && L.q && L.order !== 'V2') { if (L.agglut && L.q === 'ko') { toks = toks.filter(Boolean); toks[toks.length - 1] += 'ko'; } else if (L.agglut && L.q === 'mi') toks.push(L.q); else { toks.unshift(L.q); gtoks.unshift('Q'); } }
  const native = cap(toks.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()) + (spec.question ? '?' : '.');
  const gloss = gtoks.filter(Boolean).join(' ');
  const subjEn = S.g === 'i' ? 'I' : S.g;
  const vEn = spec.verb || 'speak';
  const third = !subjPron || false;
  const singularThird = !subjPron;
  let english;
  if (spec.question) english = (tense === 'past' ? 'Did ' : singularThird ? 'Does ' : 'Do ') + subjEn + ' ' + vEn + (O ? ' ' + O.g : '') + (ADV ? ' ' + ADV.g : '') + '?';
  else {
    let verbEn = tense === 'past' ? (EN_PAST[vEn] || vEn + 'ed') : spec.neg ? vEn : singularThird ? en3(vEn) : vEn;
    const aux = spec.neg ? (tense === 'past' ? 'did not' : singularThird ? 'does not' : 'do not') : '';
    english = cap([subjEn, aux, verbEn, O?.g, ADV?.g].filter(Boolean).join(' ')) + '.';
  }
  void third;
  return { native, gloss, english, lang: L.name, order: L.order };
}

export function lexicon(nationId) {
  const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null;
  return Object.fromEntries(Object.entries(N.lang.V).map(([k, [native, en]]) => [k, { native, en }]));
}

export function languageOf(nationId) {
  const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null;
  const { V, ...rest } = N.lang;
  return { ...rest, vocabularySize: Object.keys(V).length, vocabulary: lexicon(N.id) };
}

export function translate(nationId, concepts) { const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null; return (Array.isArray(concepts) ? concepts : String(concepts).split(/\s+/)).map((c) => ({ en: c, native: word(N.lang, c) })); }

// ================================================================== speech fingerprints
const LEX_KEYS = ['peace', 'trade', 'grain', 'border', 'sea', 'river', 'law', 'treaty', 'guest', 'friend', 'honour', 'home', 'family', 'weather'];
export function getForeignSpeechFingerprint(nationId) {
  const N = NATIONS[nationIdOf(nationId) || nationId]; if (!N) return null;
  const L = N.lang;
  return {
    nationId: N.id, nation: N.name, language: L.name, endonym: L.endonym, order: L.order, phonology: L.phonology, orthography: L.orthography,
    greetings: L.greetings.map(([native, en]) => ({ native, en })), farewells: L.farewells.map(([native, en]) => ({ native, en })),
    polite: L.polite.map(([native, en]) => ({ native, en })), proverbs: L.proverbs.map(([native, en]) => ({ native, en })),
    cadence: L.cadence, idiom: L.idiom.slice(), honorifics: { ...N.honorific }, titles: { ...N.titles },
    lexicon: Object.fromEntries(Object.entries(L.V).filter(([k]) => LEX_KEYS.includes(k)).map(([k, [native, en]]) => [k, { native, en }])),
    codeSwitch: true,
  };
}

// a line in the foreign voice. mode: 'native' (own tongue with translation), 'mixed' (native formula + English), 'english'
export function speakForeign(nation, o = {}) {
  const id = nationIdOf(nation, o.G); const N = NATIONS[id]; if (!N) return null;
  const r = o.rng || rngOf('fn:speak:' + id + ':' + (o.seed ?? '') + ':' + (o.intent || 'greet'));
  const L = N.lang, intent = o.intent || 'greet';
  const mode = o.mode || (intent === 'greet' || intent === 'farewell' ? 'mixed' : 'english');
  const pair = intent === 'farewell' ? pick(r, L.farewells) : intent === 'proverb' ? pick(r, L.proverbs) : intent === 'polite' ? pick(r, L.polite) : pick(r, L.greetings);
  const follow = o.english || (intent === 'proverb' || intent === 'polite' ? '' : '');
  let text, native = pair[0], english = pair[1];
  const s = o.spec ? say(id, o.spec) : null;
  if (s) english = english + ' ' + s.english;
  if (mode === 'native') { if (s) native = native + ' ' + s.native; text = native + ' (' + english + ')'; }
  else if (mode === 'mixed') text = (native + (follow ? ' ' + follow : s ? ' ' + s.english : '')).trim();
  else text = (english + (follow ? ' ' + follow : '')).trim();
  return { text, native, english, mode, intent, nationId: id, language: L.name, honorific: N.honorific[o.fem ? 'f' : 'm'] };
}

// ================================================================== profiles
export function getNationProfile(nationId, G = null) {
  const id = nationIdOf(nationId, G); const N = NATIONS[id]; if (!N) return null;
  const P = PEOPLES[id];
  return {
    id, name: N.name, adj: N.adj, founding: !N.risen, capital: N.capital, towns: N.towns.slice(),
    folk: P?.folk || N.adj + ' people',
    names: { male: N.names.m.slice(), female: N.names.f.slice(), family: N.names.last.slice(), order: N.names.order, patronymic: N.names.patronymic || null },
    titles: { ...N.titles }, honorific: { ...N.honorific },
    culture: JSON.parse(JSON.stringify(N.culture)),
    customs: { greeting: P?.hi ? P.hi('sir') : N.lang.greetings[0][1], farewell: P?.bye || N.lang.farewells[0][1], guestCustom: P?.meet?.lesson || N.culture.customs[0], council: P?.council || N.culture.government, gift: P?.gift || null },
    language: languageOf(id), speech: getForeignSpeechFingerprint(id),
    climate: { ...N.climate },
  };
}

export function listForeignNations(G = null) {
  const out = FOUNDING.map((id) => ({ id, name: NATIONS[id].name, live: true }));
  const gn = G?.career?.s?.geo?.n || {};
  for (const [k, v] of Object.entries(gn)) { const id = RISEN[v?.name]; if (id) out.push({ id, name: v.name, geoId: k, live: !v.dead, from: gn[v.from]?.name || v.from || null }); }
  for (const [nm, id] of Object.entries(RISEN)) if (!out.some((x) => x.id === id)) out.push({ id, name: nm, live: false, potential: true });
  return out;
}

// ================================================================== Jupiter Sentience for foreign citizens
const VALUES = ['duty', 'honesty', 'ambition', 'empathy', 'thrift', 'courage', 'faith', 'loyalty'];
const DRIVES = ['curiosity', 'comfort', 'belonging', 'ambition', 'duty', 'rest', 'conscience', 'homesickness'];
const MEM_MAX = 12, BOND_MAX = 6;
const LIVED = new Map();   // key -> lived state (only what changed is saved)
let GREF = null;

const ACTIONS = [
  { act: 'write_home', doing: 'writing a letter home', drive: 'homesickness', value: 'loyalty' },
  { act: 'seek_compatriot', doing: 'looking for someone from home to talk to', drive: 'belonging', value: 'loyalty' },
  { act: 'observe_place', doing: 'studying how things are done here', drive: 'curiosity', value: 'ambition' },
  { act: 'tend_duty', doing: 'attending to the business they came for', drive: 'duty', value: 'duty' },
  { act: 'rest', doing: 'resting', drive: 'rest', value: 'thrift' },
  { act: 'seek_comfort', doing: 'looking for a warm meal and a quiet corner', drive: 'comfort', value: 'thrift' },
  { act: 'keep_faith', doing: 'keeping their own custom quietly', drive: 'conscience', value: 'faith' },
  { act: 'make_friend', doing: 'striking up a conversation with someone nearby', drive: 'belonging', value: 'empathy' },
  { act: 'advance', doing: 'looking for an opening that serves their country', drive: 'ambition', value: 'ambition' },
];

function baseInner(id, key) {
  const N = NATIONS[id], r = rngOf('fn:inner:' + id + ':' + key);
  const v = {}, d = {};
  for (const k of VALUES) v[k] = r2(clamp((N.culture.values[k] ?? 0.6) + (r() - 0.5) * 0.3, 0.05, 0.98));
  for (const k of DRIVES) d[k] = r2(0.25 + r() * 0.5);
  d.homesickness = r2(0.35 + r() * 0.4);
  return { v, d };
}

function lived(key, id) {
  let L = LIVED.get(key);
  if (!L) { const b = baseInner(id, key); L = { id, born: b, v: { ...b.v }, d: { ...b.d }, mood: 0, mem: [], bonds: {}, act: null, n: 0 }; LIVED.set(key, L); }
  return L;
}

function remember(L, kind, text, val = 0, who = null) {
  const e = { d: GREF?.career?.s?.day ?? 0, k: kind, t: String(text).slice(0, 100), e: r2(clamp(val, -1, 1)) }; if (who) e.w = String(who).slice(0, 40);
  L.mem.unshift(e); if (L.mem.length > MEM_MAX) L.mem.pop();
}

// weigh possible acts against drives, values, memories and the hour; the person chooses (tempered sampling over own scores)
export function chooseAction(key, o = {}) {
  const L = LIVED.get(key); if (!L) return null;
  const r = o.rng || rngOf('fn:choose:' + key + ':' + (o.tick ?? L.n));
  const hour = o.hour ?? ((GREF?.clock?.minute ?? 720) / 60) % 24;
  const scored = ACTIONS.map((a) => {
    let s = (L.d[a.drive] ?? 0.4) * 1.2 + (L.v[a.value] ?? 0.5) * 0.6;
    if (a.act === 'rest') s += hour >= 22 || hour < 6 ? 0.8 : -0.2;
    if (a.act === 'write_home') s += Math.min(0.5, L.mem.filter((m) => m.k === 'slight' || m.k === 'lonely').length * 0.15);
    if (a.act === 'make_friend') s += L.mood > 0 ? 0.2 : -0.1;
    if (L.act === a.act) s -= 0.35;
    s += (r() - 0.5) * 0.5;
    return { a, s };
  });
  const T = 0.25, mx = Math.max(...scored.map((x) => x.s));
  const ws = scored.map((x) => Math.exp((x.s - mx) / T)), sum = ws.reduce((a, b) => a + b, 0);
  let u = r() * sum, idx = 0; for (; idx < ws.length - 1; idx++) { u -= ws[idx]; if (u <= 0) break; }
  const chosen = scored[idx].a;
  L.act = chosen.act; L.n++;
  L.d[chosen.drive] = r2(clamp(L.d[chosen.drive] - 0.25, 0, 1));
  for (const k of DRIVES) if (k !== chosen.drive) L.d[k] = r2(clamp(L.d[k] + 0.03 + r() * 0.03, 0, 1));
  return { act: chosen.act, doing: chosen.doing };
}

export function reflectForeign(key, ev = {}) {
  const L = LIVED.get(key); if (!L) return null;
  const val = ev.valence ?? ({ kindness: 0.5, gift: 0.4, praise: 0.4, slight: -0.5, insult: -0.7, help: 0.5, lonely: -0.3 }[ev.kind] ?? 0);
  L.mood = r2(clamp(L.mood + val * 0.4, -1, 1));
  remember(L, ev.kind || 'event', ev.text || ev.kind || 'something happened', val, ev.who);
  if (ev.who) { const b = L.bonds[ev.who] || (L.bonds[ev.who] = { t: 0, n: 0 }); b.t = r2(clamp(b.t + val * 0.3, -1, 1)); b.n++; const ks = Object.keys(L.bonds); if (ks.length > BOND_MAX) { ks.sort((a, c) => Math.abs(L.bonds[a].t) - Math.abs(L.bonds[c].t)); delete L.bonds[ks[0]]; } }
  if (ev.kind === 'slight' || ev.kind === 'insult') L.d.homesickness = r2(clamp(L.d.homesickness + 0.1, 0, 1));
  return { mood: L.mood };
}

function personKey(npc) { const p = npc?.p || npc; return String(npc?.id ?? p?.id ?? npc?.name ?? p?.name ?? ''); }

export function getForeignCitizenProfile(npc, o = {}) {
  if (!npc) return null;
  const p = npc.p || npc;
  let id = nationIdOf(npc, GREF) || nationIdOf(p, GREF);
  if (!id && o.nation) id = nationIdOf(o.nation, GREF);
  if (!id) return null;
  const N = NATIONS[id];
  const name = npc.name || p.name || '';
  const fem = !!(npc.look?.[6] ?? p.look?.[6]);
  const key = 'f:' + id + ':' + (personKey(npc) || name);
  const L = lived(key, id);
  if (!L.act) chooseAction(key);
  const role = npc.role === 'envoy' ? 'envoy' : npc.visit ? 'visitor' : npc.role || 'visitor';
  return {
    key, nationId: id, nation: N.name, name, fem, role, title: titleFor(id, role, { fem }),
    home: { capital: N.capital, town: N.towns[hashStr(name) % N.towns.length] },
    language: N.lang.name, speech: getForeignSpeechFingerprint(id),
    inner: { values: { ...L.v }, drives: { ...L.d }, mood: L.mood, memories: L.mem.map((m) => ({ ...m })), bonds: JSON.parse(JSON.stringify(L.bonds)), doing: L.act, loyaltyToHome: r2(clamp(0.55 + L.v.loyalty * 0.4, 0, 1)) },
    visit: npc.visit ? { ...npc.visit } : null,
    foreign: true,
  };
}

export function generateForeignCitizen(nation, o = {}) {
  const id = nationIdOf(nation, GREF); const N = NATIONS[id]; if (!N) return null;
  const seed = o.seed ?? Math.floor(Math.random() * 1e9);
  const r = rngOf('fn:citizen:' + id + ':' + seed);
  const nm = generateName(id, { rng: r, fem: o.fem, formal: o.formal });
  const role = o.role || 'visitor';
  const key = 'f:' + id + ':gen:' + seed;
  const L = lived(key, id);
  const choice = chooseAction(key, { rng: r });
  return {
    key, id: key, nationId: id, nation: N.name, realm: FOUNDING.includes(id) ? id : null, seed,
    name: nm.name, fullName: nm.full, given: nm.given, family: nm.family, fem: nm.fem,
    role, title: titleFor(id, role, { fem: nm.fem }), home: pick(r, N.towns),
    language: N.lang.name, greeting: speakForeign(id, { intent: 'greet', fem: nm.fem, rng: r, mode: o.mode || 'mixed' }),
    inner: { values: { ...L.v }, drives: { ...L.d }, mood: L.mood, doing: choice?.doing || null, loyaltyToHome: r2(clamp(0.55 + L.v.loyalty * 0.4, 0, 1)) },
    foreign: true,
  };
}

export function generateDelegation(nation, o = {}) {
  const id = nationIdOf(nation, GREF); if (!id) return null;
  const size = o.size ?? 3, seed = o.seed ?? 1;
  const roles = o.roles || ['envoy', 'delegate', 'scholar', 'delegate', 'soldier'];
  const members = [];
  for (let i = 0; i < size; i++) members.push(generateForeignCitizen(id, { seed: seed * 100 + i, role: i === 0 ? 'envoy' : roles[i % roles.length] }));
  return { nationId: id, nation: NATIONS[id].name, members, greeting: speakForeign(id, { intent: 'greet', seed }), speech: getForeignSpeechFingerprint(id) };
}

// ================================================================== per-nation natural weather
// Deterministic from the calendar and the nation's own climate alone: seasonal solar cycle by latitude, continentality,
// maritime moderation, elevation lapse, prevailing winds and multi-day air masses. Nothing here reads story, mood,
// relations or lore.
function noise1(seed, x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const a = rngOf(seed + ':' + i)(), b = rngOf(seed + ':' + (i + 1))();
  return a + (b - a) * u;
}
const WX_WORDS = { clear: 'clear', fair: 'fair', cloud: 'cloudy', rain: 'rain', storm: 'storm', snow: 'snow', fog: 'fog', wind: 'windy' };

export function climateOf(nationId, G = null) { const id = nationIdOf(nationId, G); return id ? { nationId: id, ...NATIONS[id].climate } : null; }

export function weatherOf(nationId, day, G = null) {
  const id = nationIdOf(nationId, G); const N = NATIONS[id]; if (!N) return null;
  const C = N.climate; day = Math.floor(day ?? GREF?.career?.s?.day ?? 1);
  const doy = doyOf(day);
  const solar = -Math.cos((2 * Math.PI * (doy - 14)) / 365);
  const latAmp = 0.55 + (C.lat / 90) * 0.9;
  const seasonal = C.ampC * latAmp * solar * (0.6 + 0.4 * C.continentality) / 0.8;
  const synoptic = (noise1('syn:' + id, day / 3.2) - 0.5) * (6 + 6 * C.continentality);
  const daily = (noise1('day:' + id, day) - 0.5) * 3;
  const tempC = C.baseC + seasonal + synoptic + daily - (C.elevation / 1000) * 6.5;
  const pressure = 1013 + (noise1('p:' + id, day / 2.6) - 0.5) * 36 - synoptic * 0.4;
  const moist = noise1('m:' + id, day / 2.1);
  const humidity = clamp(0.35 + C.wet * 0.5 + (moist - 0.5) * 0.5 + (1010 - pressure) / 80, 0.05, 1);
  const windKph = Math.max(0, 6 + C.wind * 28 * noise1('w:' + id, day / 1.7) + Math.max(0, 1008 - pressure) * 0.9);
  let kind;
  if (humidity > 0.62 && pressure < 1006) kind = windKph > 38 ? 'storm' : tempC <= 0.5 ? 'snow' : 'rain';
  else if (humidity > 0.55 && tempC <= 0 && moist > 0.45) kind = 'snow';
  else if (humidity > 0.9 && windKph < 10 && tempC > 0) kind = 'fog';
  else if (windKph > 40) kind = 'wind';
  else if (humidity > 0.7) kind = 'cloud';
  else if (humidity > 0.5) kind = 'fair';
  else kind = 'clear';
  const precipMm = ['rain', 'storm'].includes(kind) ? r1(1 + moist * 14 * (kind === 'storm' ? 1.6 : 1)) : kind === 'snow' ? r1(0.5 + moist * 6) : 0;
  return {
    nationId: id, nation: N.name, day, season: seasonOf(day), kind, label: WX_WORDS[kind],
    tempC: r1(tempC), tempF: r1(tempC * 9 / 5 + 32), pressureHpa: Math.round(pressure), humidity: r2(humidity),
    windKph: r1(windKph), windFrom: C.prevailing, precipMm, snowCover: tempC < 0 && ['snow', 'cloud', 'fog'].includes(kind),
    climate: C.zone, lat: C.lat,
  };
}

export function forecastOf(nationId, day, days = 5, G = null) { const out = []; for (let i = 0; i < days; i++) out.push(weatherOf(nationId, (day ?? GREF?.career?.s?.day ?? 1) + i, G)); return out; }

export function homeWeatherLine(nationId, day, G = null) {
  const w = weatherOf(nationId, day, G); if (!w) return null;
  const c = w.kind === 'snow' ? 'snow' : w.kind === 'rain' || w.kind === 'storm' ? 'rain' : w.kind === 'wind' ? 'wind' : w.tempC < 3 ? 'cold' : 'sun';
  const s = say(w.nationId, { subj: 'I', verb: 'see', obj: { n: c, def: false }, adv: w.season === 'winter' ? 'winter' : 'today' });
  return { ...w, native: s.native, english: s.english, gloss: s.gloss, language: NATIONS[w.nationId].lang.name };
}

// ================================================================== save / load (compact)
export function serializeForeign() {
  const p = {};
  for (const [k, L] of LIVED) {
    if (k.includes(':gen:')) continue;   // generated samples are not people of the world
    const dv = {}, dd = {};
    for (const v of VALUES) if (Math.abs(L.v[v] - L.born.v[v]) >= 0.005) dv[v] = L.v[v];
    for (const d of DRIVES) if (Math.abs(L.d[d] - L.born.d[d]) >= 0.005) dd[d] = L.d[d];
    const e = {};
    if (Object.keys(dv).length) e.v = dv; if (Object.keys(dd).length) e.d = dd;
    if (Math.abs(L.mood) >= 0.005) e.m = L.mood;
    if (L.mem.length) e.e = L.mem.map((m) => [m.d, m.k, m.t, m.e, m.w || 0]);
    if (Object.keys(L.bonds).length) e.b = Object.fromEntries(Object.entries(L.bonds).map(([n, b]) => [n, [b.t, b.n]]));
    if (Object.keys(e).length) p[k] = e;
  }
  return Object.keys(p).length ? { v: VERSION, p } : null;
}

export function restoreForeign(data) {
  if (!data || !data.p) return 0;
  let n = 0;
  for (const [k, e] of Object.entries(data.p)) {
    const id = k.split(':')[1]; if (!NATIONS[id]) continue;
    const L = lived(k, id);
    if (e.v) Object.assign(L.v, e.v); if (e.d) Object.assign(L.d, e.d);
    L.mood = e.m ?? 0;
    L.mem = (e.e || []).map((m) => { const o = { d: m[0], k: m[1], t: m[2], e: m[3] }; if (m[4]) o.w = m[4]; return o; });
    L.bonds = Object.fromEntries(Object.entries(e.b || {}).map(([nm, b]) => [nm, { t: b[0], n: b[1] }]));
    n++;
  }
  return n;
}

function persist() { if (!GREF?.career?.s) return; const d = serializeForeign(); if (d) GREF.career.s.fn = d; else delete GREF.career.s.fn; }

// ================================================================== wiring into the running game
export const api = {
  VERSION, NATIONS: () => ALL_IDS.slice(), listForeignNations: (G) => listForeignNations(G || GREF), getNationProfile: (id) => getNationProfile(id, GREF),
  nationIdOf: (x) => nationIdOf(x, GREF), generateName, titleFor, generateForeignCitizen, generateDelegation,
  getForeignCitizenProfile, getForeignSpeechFingerprint, speakForeign, say, lexicon, languageOf, translate,
  climateOf: (id) => climateOf(id, GREF), weatherOf: (id, day) => weatherOf(id, day, GREF), forecastOf: (id, day, n) => forecastOf(id, day, n, GREF), homeWeatherLine: (id, day) => homeWeatherLine(id, day, GREF),
  chooseAction, reflectForeign, serializeForeign, restoreForeign, persist, _lived: LIVED,
};

export function startForeignNations(G, bus = null) {
  GREF = G;
  try { restoreForeign(G?.career?.s?.fn); } catch (e) { console.warn('foreign nations restore', e); }
  // new foreign people (visitors from abroad, newly arrived envoys and attaches) are named from their nation's own stock;
  // people already named in a save keep their names
  try { if (nameSource) nameSource.fn = (k, r, fem) => { if (!NATIONS[k]) return null; const n = generateName(k, { rng: r, fem }); return { name: n.name, fem: n.fem }; }; } catch (e) { console.warn('foreign names', e); }
  const seedCast = () => {
    const list = G?.cast?.list || [];
    for (const n of list) { if (n.realm && NATIONS[n.realm]) { const k = 'f:' + n.realm + ':' + (personKey(n) || n.name); if (!LIVED.has(k)) { lived(k, n.realm); chooseAction(k); } n.foreignNation = n.realm; } }
  };
  setTimeout(seedCast, 4000);
  if (bus?.on) {
    bus.on('newday', () => { try { seedCast(); for (const [k, L] of LIVED) if (!k.includes(':gen:')) chooseAction(k, { tick: (G.career?.s?.day ?? 0) + L.n }); persist(); } catch (e) { console.warn('foreign nations day', e); } });
    bus.on('bark', (b) => { try { const n = b?.npc; if (n?.realm && NATIONS[n.realm] && b.text) { const k = 'f:' + n.realm + ':' + (personKey(n) || n.name); remember(lived(k, n.realm), 'talk', b.text, 0); } } catch (e) { } });
  }
  G.foreignNations = api;
  if (typeof window !== 'undefined') { window.__onu = window.__onu || G; window.__onu.foreignNations = api; window.__onu.getForeignCitizenProfile = getForeignCitizenProfile; window.__onu.getForeignSpeechFingerprint = getForeignSpeechFingerprint; }
  return api;
}
export default api;
