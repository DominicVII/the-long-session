// Whole books. books.js decides what a book on a shelf is (its title, its author, its kind, its state); this writes it
// out in full: a table of contents and chapters of several pages each, set in pages for the reader. Everything is drawn
// from the world as it stands (the states and their returns, the annals, the members and what they have said, the tales
// of the First Consul, the nation's wars) and from the book's own seed, so the same book always reads the same.
// The academies' libraries keep their own shelves: regulations, drill, tactics, gunnery, seamanship, campaign histories.
import { rng } from '../util.js';

const pk = (r, a) => a[Math.floor(r() * a.length)];
const cap = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const shuffle = (r, a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// set chapters ([title, [paragraph...]]) into pages of about a reader's screen each
export function paginate(chapters, per = 1250) {
  const P = [], toc = [];
  chapters.forEach(([title, paras], ci) => {
    toc.push([ROMAN[ci] || String(ci + 1), title, P.length + 2]);
    let cur = `Chapter ${ROMAN[ci] || ci + 1}\n${title}\n\n`, first = true;
    for (const p of paras) {
      if (!first && cur.length + p.length > per) { P.push(cur.trim()); cur = ''; }
      cur += p + '\n\n'; first = false;
    }
    if (cur.trim()) P.push(cur.trim());
  });
  P.unshift('Contents\n\n' + toc.map(([n, t, pg]) => `${n}.  ${t} \u2026 ${pg}`).join('\n'));
  return P;
}

function world(G) {
  const S = G.seed || {}, s = G.career?.s || {};
  return {
    S, s, nation: S.nation?.name || 'the Republic', states: S.states || [], people: (S.people || []).filter((p) => p.name),
    annals: (s.annals || S.annals || []).slice().sort((a, b) => a.d - b.d), tales: S.lore?.tales || [], races: S.raceBook || [],
    y0: S.clock?.year0 || 1812,
  };
}


// ------------------------------------------------------------------ the body of each chapter: seeded paragraphs from each kind's own
// stock of sentences, filled with the book's names and places, so a chapter reads at length and the same book always the same
const BANK = {
  history: ['The county records are kept in a room above the courthouse that floods every third spring, and the author spent a winter there with a lamp and a blanket.', 'A road is a political argument made of stone: who asked for it, who paid for it, and whose farm it went around.', 'The parish registers are better history than the newspapers, because nobody expected anyone to read them.', 'Every town in {S} claims to be the oldest, and the author has decided to let them.', 'When the capital sends a commission, {S} feeds it well and tells it nothing.', 'Prices rose and fell with the harvest, and members rose and fell with the prices.', 'The schoolhouses tell the story better than the town halls: one room, then two, then a building with a bell tower and a name over the door.', 'The old men at the market remember every election as a betrayal and every flood as a reckoning.', 'There was a decade when nothing happened in {S}, and the people who lived through it remember it as the best of their lives.', 'Trade followed the river, and the law followed the trade, usually a year behind.', 'The young leave for the capital and come back to be buried, and in between they write letters home that their mothers keep.', 'It is said in {S} that a promise made at a funeral is binding, and members have been held to it.', 'The census-takers were met at the door with bread and lies in roughly equal measure.', 'No single family has ever run {S}, though three have tried, and their portraits still hang in the same hall.', 'The capital calls it stubbornness. {S} calls it memory.', 'A bridge built in one decade is paid for in the next and argued over in the one after that.', 'The churches are full on feast days and the taverns on election nights, and the same men are in both.', 'There is a saying in {S}: the capital is far, and the river is near.', 'Every member who has forgotten where they came from has been reminded, at the next election, by the people who had not.', 'The papers in {S} print the votes of its members in full, every week, and the members read them more carefully than anyone.'],
  memoir: ['I kept a diary for thirty years and threw most of it away; what remains is what I could not bear to burn.', 'The doorkeepers know more than the members, and the good members know it.', 'There is a particular silence in the chamber just before a close vote, and I have never heard it anywhere else.', 'My wife said the House had taken the best years of me, and I said it had taken the loudest ones.', 'I learned to read a bill from the back, where the money is.', 'Some evenings the corridor was so crowded that you could not pass without being asked for something.', 'I made one speech I am proud of and forty I would rather forget, and the papers printed the forty.', 'A member who has never been afraid of losing has never been worth voting for.', 'I answered every letter, even the rude ones, especially the rude ones.', 'The cloakroom coffee was terrible for my whole career, and it was the best part of the day.', 'I have been called a traitor by both sides in the same week, which I took as evidence that I was doing the job.', 'Nobody prepares you for the trains: the hours between the capital and home, with the papers and the window and your own thoughts.', 'I came to like my opponents better than some of my friends, because they told me the truth to my face.', 'When my mother died the House stood for a minute, and I have never forgotten who did not.', 'There are bills I voted for that I would vote against today, and I have stopped pretending otherwise.', 'The work is mostly reading. The rest is waiting, and the waiting is where the deals are made.', 'I was offered a bribe once, by a man who did not call it one, and I have wondered since how many I failed to recognise.', 'Power is less interesting from the inside. It is mostly paperwork and tiredness.', 'In the end the people at home do not remember your votes. They remember whether you came to the funeral.', 'I wrote this book on the kitchen table in the house where I was born, which seemed right.'],
  novel: ['The lamps on Front Street came on one by one, as if the street were thinking about it.', '{H} lay awake and listened to the river, which had nothing to say and said it all night.', 'There was a smell of bread from the bakery that made everything seem less serious than it was.', 'The bells of St. Willibrord\u2019s rang the quarter, and then the half, and still nobody spoke.', 'It is the way of small towns to know everything and say nothing until the saying will do harm.', '{R} had a way of smiling that made people check their pockets afterwards.', 'The landlady set out two cups instead of one, and said nothing about it.', 'Rain came off the river in sheets and the cobbles shone like wet slate.', 'At the café the chess players did not look up, which in Esopus is how you know they are listening.', '{H} wrote a letter, read it over, and burned it in the grate.', 'Somewhere a door closed, carefully, the way doors close when someone does not want to be heard.', 'There are no secrets in a town this size, only things that are not yet spoken of.', 'The ferry horn sounded twice, which meant fog, which meant nobody was leaving tonight.', '{R} was waiting at the corner, as if by accident, which it was not.', 'The Courier came out at six and by seven the whole street had read it twice.', 'In the market the fishwives were already arguing about it, and they had the details nearly right.', '{H} thought of leaving, and did not, and could not have said why.', 'The clock in the Town Hall tower had been four minutes slow for a generation, and the town ran on its time.', 'Nobody said the word, but everyone was thinking it.', 'By morning the river had risen another foot and the town had made up its mind.'],
  army: ['The instructor demonstrates once at full speed, once by the numbers, and then the section does it until it is right.', 'A cadet who cannot explain a rule cannot be trusted to break it when the ground demands.', 'Every movement has a reason, and the reason is usually a man who did it the other way and did not come home.', 'In the field the regulation is the floor, not the ceiling: the good officer does all of it and then a little more.', 'Practise in daylight what you will need at night; practise at night what you will need in rain.', 'The sergeant\u2019s eye is the measure: if he looks twice, it was wrong.', 'Write it in the notebook, learn it by heart, and then throw away the notebook in your head and do it.', 'Officers are inspected by their men every day, whether they know it or not.', 'Keep the rifle clean, the feet dry, the water full, and the orders short.', 'A plan that cannot be told to a corporal in one breath is not yet a plan.', 'The second-class year is examined on all of this, aloud, before the board.', 'Most of war is waiting and walking; the drill book is how an army waits and walks without coming apart.'],
  navy: ['The sea does not grade on effort; a knot either holds or it does not.', 'Every evolution is rehearsed alongside before it is tried at sea.', 'The midshipman who knows the ship from keel to truck is worth two who know only the bridge.', 'Log everything. The log is the ship\u2019s memory and, in a court, her defence.', 'Weather is read three ways: the glass, the sky and the sea, and when they disagree the sea is right.', 'A good officer of the watch is never surprised; he has already imagined it.', 'Report early, report plainly, and report again when it changes.', 'Small boats teach seamanship better than great ships, because in a small boat the sea is close enough to touch.', 'The ship comes first, the crew second, yourself a long way third.', 'At the Academy this is examined afloat, in the training ship, in all weathers.'],
  tales: ['The old people tell it on the long nights, when the fire needs feeding and the children need keeping awake.', 'There is a stone by the road where, they say, it happened; it has been moved twice and is still the stone.', 'Schoolmasters forbid the story and then tell it themselves at the end of term.', 'Some versions have a horse in them, and some have a ferry, and one has both.', 'Every teller adds a detail, and every listener remembers a different one.', 'In one town they ring a bell at the hour it is supposed to have happened.', 'The author has heard it told in anger and in tenderness, and both seemed right.', 'Nobody who tells it claims to have seen it; everyone claims to know someone who did.'],
};
function body(r, kind, n, fill = {}) {
  const B = BANK[kind]; if (!B) return [];
  const out = [], deck = shuffle(r, B); let k = 0;
  for (let i = 0; i < n; i++) { const m = 3 + Math.floor(r() * 3), ss = []; for (let j = 0; j < m; j++) ss.push(deck[k++ % deck.length]); out.push(ss.join(' ').replace(/\{S\}/g, fill.S || 'the state').replace(/\{H\}/g, cap(fill.H || 'they')).replace(/\{R\}/g, cap(fill.R || 'the stranger'))); }
  return out;
}

// ------------------------------------------------------------------ a history of a state
function history(G, b, r, W, st) {
  const mem = W.people.filter((p) => p.state === st.n), races = W.races.filter((x) => x.st === st.n);
  const news = W.annals.filter((a) => a.t && a.t.includes(st.n));
  const creed = st.creed === 'latin' ? 'the old Latin rite' : st.creed === 'consul' ? 'the Consular Rite' : st.creed || 'the faith of their grandparents';
  const ch = [];
  ch.push(['The Land and Its People', [
    `${st.n} is ${st.note || 'a state that does not explain itself to strangers'}. The author has walked a good part of it and driven the rest, and has found that its people describe it in the same three ways: by its weather, by its roads, and by what the capital has failed to do for it.`,
    `${pk(r, ['The soil is heavy and the farms are old.', 'Its towns sit on the water, and the water decides a great deal.', 'It is a state of small towns that think of themselves as cities and one city that thinks of itself as a state.', 'The hills keep the towns apart, and the towns like it that way.'])} ${pk(r, ['A family that has held its land for four generations is not thought old there.', 'Strangers are welcome for a week and watched for a year.', 'Everyone knows whose cousin keeps the mill.', 'Sunday is kept, and Monday starts early.'])}`,
    `It sends ${st.seats || 'its'} members to the House. That number has been argued over at every census, and every argument has been lost by someone who swore it would not be forgotten. In ${st.n} it has not been.`,
    `The people hold to ${creed}. The author has sat through enough of its services to say that it is not a matter of form there: the parish keeps the register of births and the memory of quarrels, and a member who forgets either does not stand twice.`,
  ]]);
  ch.push(['The First Families', [
    `The oldest names in ${st.n} are ${pk(r, ['on the war memorials and the mill deeds', 'in the parish registers before they are anywhere else', 'carved over the doors of the first stone houses', 'on the charters of the first market towns'])}. ${W.people.filter((p) => p.state === st.n && p.house).slice(0, 4).map((p) => 'The ' + p.house + 's').join(', ') || 'The founding families'} are still there, and most of them still vote the way their grandfathers voted, though they would deny it.`,
    `What the first families built was not grand. It was a road between two market towns, a bridge that held, a school with a bell. ${pk(r, ['The bridge is still there.', 'The school is a museum now, and the bell is in the new school.', 'The road has been paved four times and follows the same line.'])} The author asked a man in his eighties what the founders had wanted. He said: to be left alone, and to be listened to in the capital. He did not see a contradiction, and on reflection neither does the author.`,
    `${pk(r, ['Land was cheap and labour was dear, and the state was made by families large enough to work it.', 'The first settlers came for the water and stayed for the quarrels.', 'Trade came up the river before law did, and the law came up the river to tax it.'])} The habits of that time are still the habits of the state: thrift, suspicion of the capital, and a fondness for long meetings that decide nothing until the last ten minutes.`,
  ]]);
  ch.push(['The Returns', races.length ? [
    `The elections of ${st.n}, set down from the official returns. The author has added nothing but the order.`,
    ...races.map((x) => `In the ${x.c}th Congress, the contest ${x.k === 'gov' ? 'for Governor' : x.k === 'house' ? 'for the House' : 'for the head of the Republic'}: ${x.w || x.win || 'the winner'}${x.l || x.lose ? ' over ' + (x.l || x.lose) : ''}${x.m != null ? ', by ' + x.m : ''}.`),
    `${pk(r, ['Read them in order and a pattern appears: the state turns slowly and then all at once.', 'Read them in order and you will find no landslides, only patience.', 'What the returns do not show is the turnout in the hill towns, which has decided more than one of these.'])}`,
  ] : [
    `The returns of ${st.n} in the present Congress are still being argued over in its county halls, and the author has chosen not to print what is not yet certain.`,
    `Every election there turns on the same few towns. A candidate who carries the river towns and loses the hills has won nothing; a candidate who carries the hills and holds the river has won the state for a decade.`,
  ]]);
  ch.push(['Its Members', mem.length ? mem.slice(0, 8).map((p) => `${p.name}${p.role ? ', ' + p.role : ''}${p.bg ? ', who was ' + p.bg + ' before the House' : ''}. ${p.terms ? 'Returned ' + p.terms + (p.terms === 1 ? ' time.' : ' times.') : 'New to the House.'} ${p.lines?.say ? 'In their own words: \u201c' + String(p.lines.say).slice(0, 240) + '\u201d' : pk(r, ['Known in the corridor for keeping a promise once made.', 'Known for long speeches and short votes.', 'Rarely on the floor, always in committee.', 'Known at home for answering every letter.'])}`) : [
    `The state's members in the present Congress have asked not to be written about until they have done something worth writing about. The author respects the request and notes it.`]]);
  ch.push(['What It Wants', [
    `What ${st.n} wants from the capital is what it has always wanted: ${st.bill ? 'the ' + st.bill + ', and to be listened to before it is taxed' : 'to be listened to before it is taxed'}.`,
    `${st.unrest != null ? 'Its unrest, by the reckoning of the capital, stands at ' + Math.round(st.unrest) + '. ' : ''}${pk(r, ['That figure means less in the hill towns than in the papers.', 'The state would put it differently: it is not unrest, it is memory.', 'A visitor would not notice it. A member who stops visiting will.'])}`,
    `The author asked a grocer, a priest and a county clerk what one thing the capital should do. The grocer said: lower the price of bread. The priest said: stop sending letters and come in person. The clerk said: answer the letters we send. ${pk(r, ['All three were right.', 'None of them expected an answer.', 'The author has sent this book to the capital, and expects none either.'])}`,
  ]]);
  ch.push(['The Present Day', news.length ? [
    `From the papers, the days on which ${st.n} was news in the capital:`,
    ...news.slice(-14).map((a) => `Day ${a.d}. ${a.t}`),
    `${pk(r, ['Most of it was forgotten in the capital within the week. None of it was forgotten in the state.', 'The state reads these days differently. It always will.'])}`,
  ] : [
    `${st.n} has not been much in the capital's papers lately. Its people take that as a compliment and its members as a warning.`,
    `The next chapter of the state will be written in the House, in the corridor outside it, and in the county halls where the members go home to be told what they did wrong.`,
  ]]);
  return ch.map(([t, ps]) => [t, [...ps, ...body(r, 'history', 4 + Math.floor(r() * 3), { S: st.n })]]);
}

// ------------------------------------------------------------------ the chronicle
function chronicle(G, b, r, W) {
  const an = W.annals, ch = [];
  if (!an.length) return [['The Record', ['The annals of the present Congress are still with the printers.']]];
  const per = Math.max(10, Math.ceil(an.length / 10));
  for (let i = 0; i < an.length && ch.length < 14; i += per) {
    const seg = an.slice(i, i + per), d0 = seg[0].d, d1 = seg[seg.length - 1].d;
    ch.push([`Days ${d0} to ${d1}`, [
      pk(r, ['The papers of these days were full, and the author has kept everything that was printed once.', 'A busy stretch. The House sat late and the presses later.', 'What follows is in the order it happened. The author has resisted the urge to explain it.', 'Read these together and you will see the Congress change its mind, slowly.']),
      ...seg.map((x) => `Day ${x.d}. ${x.t}`),
      ...body(r, 'history', 2, { S: W.nation }),
    ]]);
  }
  return ch;
}

// ------------------------------------------------------------------ tales of the First Consul
function tales(G, b, r, W) {
  const T = W.tales.length ? shuffle(r, W.tales) : ['that he will come back', 'that he never slept in the same room twice', 'that he paid for his own bread'];
  const tellers = ['a dockhand at Kings Bend', 'an innkeeper on the river road', 'a schoolmistress in the hill country', 'a retired sergeant of the Guard', 'a ferryman who would not give his name', 'two sisters who disagreed on every detail', 'a parish priest', 'a girl of about ten', 'a bargeman on the night boat', 'a clerk at the land office'];
  const places = ['over a fence', 'at a wake', 'on the night ferry', 'in a queue for bread', 'in the back room of a café', 'at a christening', 'on the steps of the Rotunda', 'in a railway carriage'];
  const ch = [];
  T.slice(0, 12).forEach((t, i) => {
    const who = tellers[(i + Math.floor(r() * 5)) % tellers.length];
    ch.push([cap('that ' + String(t).replace(/^that /, '')).slice(0, 60), [
      `They say ${String(t).replace(/^that /, 'that ')}.`,
      `The author heard it first from ${who}, ${pk(r, places)}. ${pk(r, ['They told it as if it had happened to their own grandfather.', 'They told it quickly, as if it might be taken away.', 'They told it twice, the second time with more detail.', 'They told it and then asked the author not to print it, and then asked to see the proof.'])}`,
      `${pk(r, ['In the river towns the story ends there.', 'In the hill country they add that he was seen afterwards, on the road, alone.', 'In the capital they tell it with a different ending, and laugh at the river version.', 'Some tell it with a crimson coat in it, and some insist the coat was grey.'])} ${pk(r, ['Nobody the author met had any doubt it was true.', 'Everyone agreed on the beginning and no two on the end.', 'An old man said the details did not matter, only that he did it.'])}`,
      ...body(r, 'tales', 2),
      `${pk(r, ['What the tale teaches, if it teaches anything, is patience.', 'What the tale keeps alive is a manner more than a man: plain speech, a full day, a short meal.', 'The tale is told to children who will not go to bed, and to members who will not go home.', 'It is said on the Day of the First Consul in more houses than will admit it.'])} The author offers it as it was given, and swears to none of it.`,
    ]]);
  });
  return ch;
}

// ------------------------------------------------------------------ a member's memoir
function memoir(G, b, r, W, st, a) {
  const peers = shuffle(r, W.people.filter((p) => p.name !== a.name)).slice(0, 5);
  const ch = [];
  ch.push([`${a.state || 'Home'}`, [
    `I was ${a.bg || 'nobody in particular'} before I was anything else. I mention it because people in the capital forget that every member was something first, and the something stays with you longer than the seat does.`,
    `${a.state || 'Home'} was ${st?.note || 'a place where people mind their own business and yours'}. ${pk(r, ['We were not poor, but we counted.', 'My father kept the accounts of half the street in his head.', 'My mother could end an argument by setting a plate in front of you.', 'There were seven of us at the table and one opinion, which was my grandmother\u2019s.'])}`,
    `${a.house ? 'My people are the ' + a.house + 's, and they have opinions about the capital that I will not print. ' : ''}${pk(r, ['I left at nineteen and went back every summer.', 'I never meant to leave, and in a sense I never did.', 'I left for the capital with one suitcase and a letter of introduction to a man who had died.'])}`,
  ]]);
  ch.push(['Standing for the Seat', [
    `I stood because ${pk(r, ['nobody else would', 'the man who held it had stopped answering letters', 'my neighbours asked, and I was too proud to say no', 'I was angry about a bridge'])}. ${pk(r, ['I lost the first time by four hundred votes.', 'I won the first time by a margin my opponent still disputes.', 'I knocked on every door in two counties and was bitten by three dogs.'])}`,
    `A campaign is mostly kitchens. You sit in them and are told what is wrong, and the trick is to remember all of it and promise none of it until you know what it costs. ${pk(r, ['I kept a notebook. I still have it.', 'I promised one thing, and it took me two terms to do it.', 'I learned more about the state in kitchens than in any office since.'])}`,
  ]]);
  ch.push(['The First Day', [
    `The first thing they tell you in the House is where to sit. The second is who not to sit near. Nobody tells you the third thing, which is that the corridor decides more than the floor, and that the corridor has no minutes.`,
    `${pk(r, ['I wore a new coat and nobody looked at it.', 'I got lost twice between the cloakroom and the chamber.', 'A doorkeeper who had served thirty years told me which members to trust. He was right about all but one.'])} ${pk(r, ['By evening I had been asked for my vote four times and my opinion once.', 'By evening I understood that a vote is spent, not cast.', 'By evening I had made one friend and two enemies, and could not have told you how.'])}`,
  ]]);
  ch.push(['Colleagues', peers.length ? peers.map((p) => `${p.name}${p.state ? ', of ' + p.state : ''}. ${pk(r, ['We disagreed on almost everything and ate lunch together for years.', 'The best speaker I heard in the House, and the least convinced by their own speeches.', 'Kept every promise made to me, and made very few.', 'I learned to count votes by watching them count.', 'We sat on the same committee for two sessions and never once voted the same way.'])}${p.lines?.say ? ' They said to me once, and have said since in public: \u201c' + String(p.lines.say).slice(0, 180) + '\u201d' : ''}`) : ['I will not name my colleagues. They will name themselves soon enough.']]);
  ch.push(['A Vote I Lost', [
    `${pk(r, ['It was a bill about drainage, which is to say it was a bill about who pays for whose fields.', 'It was a bill about the grain reserve, and the winter proved me right too late.', 'It was a bill about the roads in the hill counties, and it lost by one vote, which was mine to change and I did not.'])}`,
    `I lost more votes than I won. I would cast every one of them again, bar two, and I will not say which. ${pk(r, ['The ones you lose teach you who your friends are.', 'The ones you lose are the ones your constituents remember.', 'Losing is the larger part of the job, and nobody campaigns on it.'])}`,
  ]]);
  ch.push(['What I Believe', [
    a.say ? `People ask me what I believe. I have said it on the floor and I will say it here: \u201c${String(a.say).slice(0, 400)}\u201d` : `People ask me what I believe. I believe a member should answer the letters, read the bill, and go home often enough to be shouted at.`,
    `${pk(r, ['If I have a regret it is the evenings. The House sat late, and my children grew up while I was voting on the drainage of somewhere I had never been.', 'If I have a regret it is the friendships I let the job end.', 'I do not regret much. I regret the bridge, which is still not built.'])}`,
    `I leave this for whoever sits in my seat after me. ${pk(r, ['Answer the letters.', 'Read the bill, all of it.', 'Go home.', 'Be kind to the doorkeepers.'])}`,
  ]]);
  return ch.map(([t, ps]) => [t, [...ps, ...body(r, 'memoir', 4 + Math.floor(r() * 3))]]);
}

// ------------------------------------------------------------------ verse
function verse(G, b, r) {
  const things = ['the river', 'the bridge at Kings Bend', 'the bells of St. Willibrord\u2019s', 'the bread at dawn', 'the House at night', 'the first frost on Front Street', 'my mother\u2019s kitchen', 'the trains to the capital', 'the harvest in the hill counties', 'the lamplighter', 'a ballot box', 'the last ferry', 'the Rotunda in snow', 'my father\u2019s coat', 'the empty chamber', 'the market on Saturday'];
  const l1 = ['It does not ask us anything.', 'I have seen it a thousand times.', 'Nobody built it for us.', 'In the morning it is still there.', 'It was here before the names.', 'We pass it and do not look.'];
  const l2 = ['It goes on, and we go with it,', 'And every time it is the first,', 'We give it what we have to give,', 'It keeps the hour the old way,', 'It holds what we let fall,'];
  const l3 = ['and nobody writes it down.', 'and the town turns over in its sleep.', 'and the light comes in low and gold.', 'and the river takes the rest.', 'as if it had been asked to.', 'and we are home before we know it.'];
  const sections = [['Morning', 7], ['The Capital', 7], ['The River Towns', 7], ['Weather', 6], ['Elegies', 6], ['Evening', 7]];
  const used = shuffle(r, things);
  let k = 0;
  return sections.map(([t, n]) => [t, Array.from({ length: n }, () => { const th = used[k++ % used.length]; return `${cap(th)}\n\n${pk(r, l1)}\n${pk(r, l2)}\n${pk(r, l3)}\n\n${pk(r, l1)}\n${pk(r, l2)}\n${pk(r, l3)}`; })]);
}

// ------------------------------------------------------------------ cookery
function cookery(G, b, r, W, st) {
  const dishes = { soup: ['pea soup, thick enough to stand a spoon in', 'onion soup with dark bread', 'barley and mutton broth', 'white bean soup with ham'], main: ['mash with kale and smoked sausage', 'pork pie with hot-water crust', 'salt cod with mustard sauce', 'roast pork with apples', 'beef braised in dark beer', 'herring fried in oats'], bake: ['rye bread, three days in the making', 'cardamom buns', 'apple cake from the hill farms', 'fried dough balls for the new year', 'honey bread for the Day of the First Consul'] };
  const ing = ['flour', 'butter', 'salt', 'two onions', 'a pound of potatoes', 'a ham hock', 'dried peas, soaked overnight', 'a cup of dark beer', 'three apples', 'a handful of currants', 'milk', 'four eggs', 'black pepper', 'a bay leaf', 'smoked sausage', 'cardamom, crushed'];
  const make = (d) => `${cap(d)}.\n\nYou will want: ${shuffle(r, ing).slice(0, 5 + Math.floor(r() * 3)).join(', ')}.\n\n${pk(r, ['Begin the night before.', 'Begin early; the day will get away from you.', 'Begin with a clean pot and a clear table.'])} ${pk(r, ['Bring it slowly to the boil and leave it be.', 'Work the dough until it stops sticking to your hands, then a little longer.', 'Brown the meat well; colour is flavour.', 'Cook the onions until they are soft and sweet, not brown.'])} ${pk(r, ['Do not let anyone hurry it.', 'Salt it more than you think.', 'Make twice as much: someone will come.', 'It is better the next day.'])}\n\n${pk(r, ['Serve it hot, at a full table.', 'Eat it standing at the stove if you must, but sit down for the second helping.', 'Serve it with mustard and an argument.', 'Wrap what is left in a cloth for the morning.'])}`;
  dishes.soup.push('fish soup from the river towns', 'chicken soup for the sick room', 'beer soup for a cold morning');
  dishes.main.push('hare in red wine', 'mutton with turnips', 'eel stewed in green herbs', 'veal with mushrooms and cream', 'cabbage stuffed with pork');
  dishes.bake.push('gingerbread for the feast days', 'butter cake with almonds', 'pancakes as thin as paper', 'plum tart from the orchards');
  const pres = ['pickled herring in brine', 'red cabbage with apple, put up for winter', 'gooseberry preserve', 'smoked sausage, hung in the chimney', 'mustard, ground at home'];
  const feast = ['the table on the Day of the First Consul', 'the harvest supper', 'a christening breakfast', 'the wake', 'Taylor Day, the seventh of July: a cake with seven candles and strawberries'];
  const extra = [['Putting By', pres.map(make)], ['Feast Days', feast.map((f) => `${cap(f)}.\n\n${pk(r, ['Everyone brings something; nobody brings the same thing twice.', 'The table is laid the night before and nobody is allowed to touch it.', 'There is always too much, and that is the point.'])} ${pk(r, ['The oldest woman in the house says grace.', 'The children carry the dishes in, in order of age.', 'The first slice goes to whoever travelled furthest.'])}\n\n` + make(pk(r, [...dishes.main, ...dishes.bake])))]];
  return [['A Word Before', [`The kitchens of ${st.n}, as its grandmothers keep them. Weights are given in the old measure. If you have no scales, use your hands; they did.`, `${pk(r, ['Every dish here has a family that claims it, and every family is wrong about the others.', 'None of these recipes is the right one. All of them are someone\u2019s.'])}`]],
    ['Soups', dishes.soup.map(make)], ['The Main of the Meal', dishes.main.map(make)], ['From the Oven', dishes.bake.map(make)], ...extra];
}

// ------------------------------------------------------------------ a novel of Esopus
function novel(G, b, r, W) {
  const hero = pk(r, ['a ferryman', 'a schoolteacher', 'a clerk at the Town Hall', 'a widow who ran the bakery', 'a young member from the country', 'a reporter on the Courier']);
  const rival = pk(r, ['the alderman for the river ward', 'a cousin back from the capital', 'the new owner of the mill', 'the editor of the Courier']);
  const secret = pk(r, ['a letter that should not have been opened', 'a debt from before the war', 'a deed to the land under the market', 'a vote that was sold for a bridge']);
  const places = ['the bridge at Kings Bend', 'the café on Front Street', 'the Town Hall steps', 'the market on Saturday', 'the night ferry', 'the Kings Bend Ground in the noise of a match', 'the room above the chemist', 'the river quay in fog'];
  const beats = [
    ['High Water', `The river was high the spring ${hero} came to Esopus. ${pk(r, ['Nobody noticed, which suited everyone.', 'The whole of Front Street noticed, and said so.', 'It rained for eleven days, and on the twelfth the town met them properly.'])}`],
    ['The Room', `They took a room ${pk(r, ['above the chemist', 'behind the bakery', 'at the end of Water Lane'])} and paid a month in advance. The landlady counted the coins twice and decided not to ask where they came from.`],
    ['Front Street', `Within a week ${hero} knew every face on Front Street and two of its secrets. Within a fortnight they had met ${rival}, which was a mistake neither of them would admit.`],
    ['The Letter', `Then there was ${secret}. It came to light at ${pk(r, places)}, as such things do, in front of exactly the wrong people.`],
    ['The Town Hall', `The vote at the Town Hall went the wrong way by one. ${cap(rival)} sat very still and did not look round, and that was how ${hero} knew.`],
    ['Fog', `For three days fog sat on the river and nobody crossed. ${cap(hero)} walked the quay at night and turned it over: who had known, who had told, who had gained.`],
    ['The Match', `At the Kings Bend Ground, in the noise of a match, it was easy to say what could not be said in a quiet room. ${cap(rival)} said it.`],
    ['Halfway Across', `On the bridge at Kings Bend, halfway across, the two of them finally spoke plainly. The river went on under them, as it does, and took no side.`],
    ['The Courier', `The Courier printed half the story on Tuesday and the other half on Thursday, and on Wednesday the whole town decided what it believed.`],
    ['Saturday', `On Saturday the market was full, and ${hero} walked through it with everyone watching and nobody saying a word. That was the town's verdict, and it was final.`],
    ['Low Water', `By midsummer the river had dropped and the stones of the old ford showed again. ${pk(r, ['Things were not mended, but they were known, which in Esopus is nearly the same.', 'Some debts were paid. Some were forgiven. One was neither.', 'The town did not forgive and did not forget; it simply went on, which it had always done.'])}`],
  ];
  const fill = [`${pk(r, ['The bells of St. Willibrord\u2019s rang the hour and nobody moved.', 'Outside, a cart went by on the cobbles, too loud for the hour.', 'Somewhere a door closed, carefully.'])}`, `${pk(r, ['It is the way of small towns to know everything and say nothing until the saying will do harm.', 'Esopus has a long memory and a short temper, and it uses both.', 'There are no secrets in a town this size, only things that are not yet spoken of.'])}`, `${pk(r, ['They went home late and did not sleep.', 'By evening everyone knew, except the one person who should have.', 'By morning it was the only thing anyone talked about.'])}`, `${pk(r, [cap(hero) + ' thought of leaving, and did not.', cap(rival) + ' sent a note, unsigned, which said only: not yet.', 'The landlady said nothing, and set out two cups instead of one.'])}`];
  return beats.map(([t, open]) => [t, [open, ...body(r, 'novel', 4, { H: hero, R: rival }), ...shuffle(r, fill), ...body(r, 'novel', 3, { H: hero, R: rival }), pk(r, [`${cap(hero)} would remember ${pk(r, places)} for the rest of their life.`, 'It was not the end of it. It was barely the beginning.', 'And the river went on.'])]]);
}

// ------------------------------------------------------------------ the academies' shelves
const MIL = {
  army: [
    ['Field Service Regulations', [
      ['Command', ['\u00a71. Command is exercised by orders, given plainly and in the fewest words that cannot be misread. An order states the task, the purpose, the means, the time, and where the commander will be.', '\u00a72. The officer who gives an order is answerable for it; the officer who receives it is answerable for carrying out its purpose, where its letter has been overtaken by events.', '\u00a73. No order is given that cannot be obeyed. An order found to be unlawful is not obeyed, and the officer refusing it reports at once, in writing, to the next superior.']],
      ['The March', ['\u00a74. A column on the march keeps its intervals: five paces between files, twenty between companies, a hundred between battalions. A halt of ten minutes is called every fifty.', '\u00a75. An advance guard of not less than a company precedes every column in the field; flank guards are posted where the ground hides an enemy.', '\u00a76. Water is the first care on the march, feet the second. An officer who has not inspected his men\u2019s feet by evening has not finished his day.']],
      ['Outposts', ['\u00a77. A force at rest is covered by a line of outposts: pickets, supports and a reserve, sited so that no part of the ground can be crossed unseen.', '\u00a78. A sentry is never relieved except by his corporal. He challenges once; on no answer, he calls the guard.', '\u00a79. Patrols go out at irregular hours and return by a different way.']],
      ['The Attack', ['\u00a710. The attack is made by fire and movement: one part fixes the enemy with fire while the other closes. No part moves that is not covered.', '\u00a711. Ground is used before numbers. A fold that hides ten men is worth a hundred in the open.', '\u00a712. The reserve is committed once, at the decisive point, by the commander in person or on his express order.']],
      ['The Defence', ['\u00a713. A position is held by depth, not by a line. Fire is arranged to cross in front of every post; obstacles are covered by fire, or they are no obstacle.', '\u00a714. Every man digs. A trench begun is a life kept.', '\u00a715. The counter-attack is prepared before the attack comes.']],
      ['The Wounded', ['\u00a716. The wounded are the charge of every man who can reach them under cover. A wound is first stopped, then dressed, then carried.', '\u00a717. Pressure, a clean pad and a firm bandage: in that order. A limb that will not stop bleeding is bound above the wound and the time is written on the man.', '\u00a718. No wounded man is left where the enemy will reach him first, if he can be carried.']],
    ]],
    ['Drill and Ceremonies', [
      ['The Position of Attention', ['Heels together, feet at an angle of forty-five degrees. Knees straight, not locked. The body erect, the chest lifted, the shoulders square and level. Arms hanging naturally, thumbs along the seams of the trousers. Head up, chin in, eyes to the front. Silent and still.', 'The position is taken on the command of execution, smartly, without a stamp. It is the foundation of all drill, and is taught first and inspected always.']],
      ['Facings', ['Right face: on the command of execution, turn ninety degrees to the right on the right heel and the left toe; bring the left foot up smartly beside the right.', 'About face: place the toe of the right foot a half-step behind and slightly left of the left heel; turn one hundred and eighty degrees to the right on both feet; finish at attention.', 'Facings are practised until the whole section turns as one man and the sound of the heels is a single sound.']],
      ['Marching', ['Quick time is one hundred and twenty steps a minute, each step thirty inches from heel to heel. The step is begun with the left foot. The arms swing naturally, six inches forward and three to the rear.', 'Double time is one hundred and eighty steps a minute, each of thirty-six inches. It is given only when the formation has first moved in quick time.', 'In column, guide is to the right unless otherwise ordered. A cadet who loses the step changes it on the left foot, by a short skip, without breaking the rhythm of the file.']],
      ['The Manual of Arms', ['Order arms: the rifle stands upright at the right side, the butt on the ground beside the right toe, the right hand holding it at the balance.', 'Shoulder arms: in three counts, the rifle is carried to the left shoulder, the left hand at the butt, the forearm horizontal.', 'Present arms: the rifle is carried before the centre of the body, upright, the trigger guard to the front. Present arms is the salute of a body under arms to the Colours and to those entitled to it.']],
      ['Parades', ['A parade is formed on its markers, dressed by the right, and reported to the parade commander by each company commander in turn: present, or with the absentees named.', 'The Colours are received with a general salute. The band plays the national air. No man moves until the Colours are posted.', 'The march past is made in column of companies, eyes right on passing the reviewing officer, at the salute for officers.']],
    ]],
    ['Notes on Infantry Tactics', [
      ['The Section', ['The section is the smallest body that can fire and move at once. It has a leader, a second, a fire group and a rifle group. One moves while the other fires.', 'The leader is where he can see and be seen: rarely in front, never behind.']],
      ['Fire', ['Fire is opened late and kept up hard. A rifle fired at nothing is a round taken from the man who needs it later.', 'Fire is directed by the leader at a named target: range, reference point, the target, the rate.']],
      ['Movement', ['Men move in short rushes from cover to cover, no more than three or four seconds in the open. They go down, crawl a pace aside, and observe before firing.', 'A move begun is finished. A section that halts in the open has already lost.']],
      ['Obstacles', ['Wire is crossed by cutting, by bridging, or not at all. It is never crossed under fire that has not been suppressed.', 'Walls are crossed one man at a time, low, with the next covering. A wall is a gift to the defence and a trap for the attack.']],
      ['Night', ['At night the section keeps closer intervals and moves on a bearing. Noise is the enemy. Every piece of kit is taped or tied.', 'A night attack is simple or it is a disaster. Its plan fits on a card.']],
    ]],
    ['A Manual of Gunnery', [
      ['The Piece', ['The field gun is served by a detachment of six: the layer, the loader, the number who sets the fuze, two at the ammunition and the commander.', 'The trail is spread and dug in before the first round. A gun that jumps is a gun that misses.']],
      ['Laying', ['Line is given by the dial sight on an aiming point; elevation by the clinometer for the range ordered. The layer reports \u201cready\u201d only when both are set and the bubble is level.', 'Corrections are given in minutes for line and in yards for range, always from the last round, never from the first.']],
      ['Ranging', ['The first round is fired at the estimated range. The observer reports over or short, left or right. The next round brackets: if over, drop four hundred; if short, add four hundred. Halve the bracket until the target is held.', 'When the bracket is closed, fire for effect.']],
      ['Safety', ['No piece is loaded until the detachment commander orders it. No piece is fired while any man is forward of the muzzle. Misfires are waited out: two minutes, by the watch, before the breech is opened.']],
    ]],
  ],
  navy: [
    ['Seamanship for Midshipmen', [
      ['The Ship', ['Forward is the bow, aft the stern; to the right looking forward is starboard, to the left port. The middle is amidships. These words are used aboard and no others.', 'A ship is divided into watches and divisions. Every man has a station for every evolution, and knows it without being told.']],
      ['Knots', ['The reef knot joins two lines of the same size. The bowline makes a loop that will not slip. The clove hitch secures to a spar. The round turn and two half hitches secures to a ring and will take a load at an angle.', 'A midshipman ties each of these in the dark, behind his back, against the clock.']],
      ['The Watch', ['The officer of the watch is responsible for the ship in his watch: her course, her speed, her lookouts and the safety of every man aboard. He does not leave the bridge until properly relieved.', 'On being relieved he reports: course, speed, ships in sight, orders in force, anything unusual. The relief repeats it back.']],
      ['The Rule of the Road', ['When two ships meet end on, each alters to starboard. When crossing, the ship that has the other on her own starboard side keeps out of the way. The overtaking ship keeps clear.', 'In doubt, slow down, sound the signal and alter early and boldly.']],
      ['Boats', ['A boat is lowered on the order of the officer of the watch and not before. The crew sits, oars tossed, until the coxswain orders \u201cgive way together\u201d.', 'In a seaway the boat is kept head to the sea. A boat broadside to the sea is a boat about to be lost.']],
      ['Man Overboard', ['The cry is \u201cman overboard, starboard (or port) side\u201d. The lookout points and does not stop pointing. The helm is put over towards the side the man fell. A lifebuoy goes over at once.', 'The ship turns back on her own track. The boat is called away. The time is logged.']],
    ]],
    ['Navigation', [
      ['Position', ['A position is fixed by two or more bearings of known marks, by a running fix, or by sights of the sun and stars. A position by dead reckoning is a guess, and is marked as such.', 'The navigator keeps the dead reckoning running at all times, and corrects it by every fix.']],
      ['The Compass', ['Variation is the angle between true and magnetic north at the ship\u2019s position; deviation is the angle caused by the ship\u2019s own iron. Both are applied, in that order, to convert a compass course to true.', 'The compass is checked every watch against a known bearing.']],
      ['Tides', ['Height and stream are taken from the tables for the nearest port, and corrected for the hour. A channel that is safe at high water may not be at low.']],
    ]],
    ['Naval Gunnery', [
      ['The Turret', ['Each gun is served by its crew under the gun captain. The turret officer controls training and elevation from the director\u2019s orders.', 'No gun fires until it is reported ready and the safety interlock is clear.']],
      ['Fire Control', ['Range is found by the rangefinder and corrected by the fall of shot. A salvo is fired; the spotter reports over, short or straddle. A straddle is held; anything else is corrected.']],
    ]],
  ],
};
function military(G, b, r, W, svc) {
  const set = MIL[svc] || MIL.army, idx = Math.floor(r() * (set.length + 1));
  if (idx >= set.length) {   // a campaign history: the nation's own battles, from the record
    const wars = (G.career?.s?.war?.log || G.career?.s?.warLog || []).slice(-40);
    const an = W.annals.filter((a) => /battle|war|front|army|fleet|offensive|ceasefire|treaty/i.test(a.t || ''));
    const items = wars.length ? wars.map((x) => typeof x === 'string' ? x : (x.d != null ? `Day ${x.d}. ` : '') + (x.t || x.text || JSON.stringify(x))) : an.map((a) => `Day ${a.d}. ${a.t}`);
    const ch = [['The Purpose of This History', [`This is a history of the campaigns of ${W.nation}, written for the instruction of ${svc === 'navy' ? 'midshipmen' : 'cadets'}. It sets down what happened, in order, and then what it teaches.`, 'It is not a book of glory. It is a book of decisions: who made them, what they knew, and what followed.']]];
    if (items.length) for (let i = 0; i < items.length && ch.length < 10; i += 6) ch.push([`The Record, Part ${ROMAN[ch.length - 1]}`, [...items.slice(i, i + 6), pk(r, ['Lesson: the side that moved first held the initiative, but not for long.', 'Lesson: supply decided this phase more than courage did.', 'Lesson: a reserve held back too long is a reserve wasted.', 'Lesson: the ground chose the battle before either commander did.'])]]);
    else ch.push(['The Record', [`${W.nation} has fought no campaign in the present Congress. Its instructors teach from the drill book and pray it stays that way.`]]);
    return { t: `The Campaigns of ${W.nation}`, ch };
  }
  const t = set[idx][0], chs = set[idx][1].slice();   // (a copy: the stock chapters are shared)
  const qs = []; chs.forEach(([ct, ps]) => ps.forEach((p) => { const m = /^(\u00a7\d+\.)?\s*([^.:]+)[.:]/.exec(p); if (m) qs.push(`Q. ${ct}: ${m[2].trim()}?\nA. ${p.replace(/^\u00a7\d+\.\s*/, '')}`); }));
  chs.push(['Questions for Recitation', [`The following are asked at recitation and at the examinations of the ${svc === 'navy' ? 'midshipmen' : 'cadets'}. The answer is given in the words of the text; an answer in other words is accepted only if nothing is lost.`, ...qs]]);
  return { t, ch: chs.map(([ct, ps]) => [ct, ps.concat(ct === 'Questions for Recitation' ? [] : body(r, svc === 'navy' ? 'navy' : 'army', 3), pk(r, ['Note for the instructor: have each cadet recite this section from memory before the period ends.', 'Note: examined in the second-class year.', 'Note: see the plates at the end of this volume.', 'Note: practise until it is done without thought.']))]) };
}

// a shelf book, written out in full; ctx.svc picks the academy shelves ('army' or 'navy')
export function volume(G, b, ctx = {}) {
  const r = rng('vol:' + b.key), W = world(G), st = W.states.find((x) => x.n === b.state) || W.states[Math.floor(r() * Math.max(1, W.states.length))] || { n: 'Nieuw Oranje', note: '' };
  const a = { name: b.by, ...(W.people.find((p) => p.name === b.by) || {}) }; a.say ||= a.lines?.say;
  let ch, t = b.t, g = b.g;
  if (ctx.svc) { const m = military(G, b, r, W, ctx.svc); ch = m.ch; t = m.t; g = ctx.svc === 'navy' ? 'naval manual' : 'military manual'; }
  else if (b.g === 'history') ch = history(G, b, r, W, st);
  else if (b.g === 'chronicle') ch = chronicle(G, b, r, W);
  else if (b.g === 'tales') ch = tales(G, b, r, W);
  else if (b.g === 'memoir') ch = memoir(G, b, r, W, st, a);
  else if (b.g === 'verse') ch = verse(G, b, r);
  else if (b.g === 'cookery') ch = cookery(G, b, r, W, st);
  else ch = novel(G, b, r, W);
  return { ...b, t, g, P: paginate(ch) };
}
