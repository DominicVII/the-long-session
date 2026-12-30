// The class syllabus bank: for every hall and subject, a run of distinct sessions, each with its own lecture in the
// instructor's voice, a Socratic dilemma, a practical / case-study problem, a moot thesis with follow-ups, and exam
// questions. game/lessonrun.js draws the next unseen session for a course from here, so consecutive classes always
// move on to fresh material, and turns it into the period's format (lecture, seminar, practicum, moot, assessment).
// Everything here is plain data; selection is deterministic (no Math.random).

// a session: [title, [lecture beats...], reading note, seminar, practicum, moot, exam]
// seminar:   [dilemma, [[position, professor's critique, a classmate's reaction], ...], index of the strongest position]
// practicum: [the material handed out, [[question, [best answer, other answers...], why], ...]]
// moot:      [thesis, [[follow-up from the chair, [best answer, others...], why], ...]]
// exam:      [[question, [right answer, wrong answers...], why], ...]
const S = (t, lec, note, sem, prac, moot, exam) => ({ t, lec, note, sem, prac, moot, exam });

export const BANK = {};

// ================================================================ Military College
BANK['mc:strategy'] = { inst: 'the Military College', field: 'strategy and tactics', sessions: [
  S('Map reading and the lie of the ground', [
    'A map is a promise about the ground, and like any promise it must be checked. Contours are lines of equal height; where they crowd together the slope is steep, where they spread the ground is gentle, and a closed ring is either a hilltop or, if the ticks point inward, a hollow.',
    'The grid reference fixes a point for everyone who holds the map. Read right along the bottom first, then up the side: four figures to the nearest hundred paces, six to the nearest ten. A reference given in the wrong order puts a battery on the wrong hill.',
    'But the ground itself decides. A ridge that looks like a wall on paper may be a gentle swell you can ride over; a stream drawn as a blue thread may be a marsh a mile wide after rain. So the officer reads the map, then looks up, and trusts the eye where the two disagree.',
  ], 'Reading: contours, grid references (eastings before northings), and checking the map against the ground.',
    ['Your patrol must cross a valley before dark. The map shows a track across the floor, but a farmer says the floor floods each spring. What do you do?', [
      ['Take the track; the map is the official record and the farmer may be mistaken.', 'The map is a record, but it is not a witness to this season. A commander who ignores local knowledge because it is not printed has confused the chart with the country.', 'But the map was drawn by the surveyors, surely they would mark a marsh?'],
      ['Send a scout to look at the valley floor, and plan the route on what he reports.', 'That is the habit we want: the map gives the plan, the ground gives the decision. You spend a little time to avoid losing the patrol.', 'And if the scout is late, we lose the light.'],
      ['Go round by the ridge whatever the scout finds, to be safe.', 'Caution is not free: the ridge is longer, and darkness on a ridge is its own danger. Safety bought without information is only a guess in a careful coat.', 'At least nobody drowns.'],
    ], 1],
    ['The sand table shows a hill marked with contours 20 paces apart. On the western side six contours lie within a finger\'s width; on the eastern side the same six spread across a hand.', [
      ['Which slope is the steeper?', ['The western slope', 'The eastern slope', 'They are equal'], 'Contours crowded together mean the height changes quickly over a short distance.'],
      ['Where would you place an observation post to watch the valley to the west?', ['On the crest, just behind it on the eastern side', 'Halfway down the western slope', 'At the foot of the eastern slope'], 'From just behind the crest you see the valley without showing yourself on the skyline.'],
    ]],
    ['Resolved: an officer who knows the map well enough need not reconnoitre the ground.', [
      ['What does a map leave out that a reconnaissance finds?', ['The present state of the ground: floods, felled woods, new works', 'The names of the hills', 'The scale'], 'A map is drawn at one moment; the ground changes.'],
      ['Then when is the map enough on its own?', ['For planning a route in outline, before the ground can be seen', 'Never', 'Always, in peacetime'], 'It is the starting point of a plan, not the end of it.'],
    ]],
    [['How is a four-figure grid reference read?', ['Eastings first, then northings', 'Northings first, then eastings', 'From the nearest town'], 'Right along the bottom, then up the side.'],
     ['What do closely spaced contours show?', ['A steep slope', 'A flat plain', 'A river'], 'Height changes quickly over a short distance.']]),
  S('The defence in depth', [
    'A defence that stakes everything on one line is a door with one bolt. Break it, and the enemy is through. Defence in depth sets several positions one behind another, so that an attacker who takes the first must form up again under fire to take the second.',
    'The forward posts watch and delay; they are not meant to die where they stand. Behind them the main position holds the crossings and the good ground, and behind that the reserve waits, placed where it can move to whichever point is threatened.',
    'The river is the defender\'s friend only if the crossings are covered. Hold the fords and bridges with fire, keep the reserve behind the ridge where the enemy\'s guns cannot see it, and let the attacker spend his strength on ground you have chosen.',
  ], 'Reading: forward posts, main position, reserve; holding the crossings; reserves kept out of sight behind the ridge.',
    ['You command the defence of a river line. Your best battalion wants to be pushed right up to the bank; your engineer wants it held back on the ridge with the crossings under fire. Whom do you follow?', [
      ['The battalion: men fight hardest when they stand on the line itself.', 'Standing on the bank puts your men under the enemy\'s guns before he even crosses, and leaves nothing behind them if the bank is lost.', 'But retreating from the bank looks like weakness.'],
      ['The engineer: hold the ridge, cover the crossings by fire, and keep a reserve.', 'Yes. The crossing is the enemy\'s weakest moment; fire on the ford does more than bayonets on the bank, and the ridge gives depth.', 'And the forward posts can still watch the bank.'],
      ['Split the battalion evenly between bank and ridge.', 'Splitting gives you two weak lines instead of one strong one with depth. Depth is about positions that support each other, not about thinning them.', 'It seems fair to both.'],
    ], 1],
    ['A sketch of the river line: two fords, one bridge, a ridge 800 paces behind the bank, and a wood on the left flank.', [
      ['Where do you site the main position?', ['On the ridge, with the fords and bridge under fire', 'Along the bank itself', 'In the wood'], 'The ridge sees the crossings and gives the defence depth.'],
      ['The enemy crosses at the left ford in strength. What does the reserve do?', ['Moves behind the ridge to counter-attack the left', 'Stays in place until ordered by the capital', 'Reinforces the bridge'], 'The reserve exists to meet the threatened point, moving under cover.'],
      ['Why keep the reserve behind the ridge rather than on it?', ['So the enemy\'s guns cannot see or shell it before it moves', 'Because the ridge is too steep', 'To keep it near the baggage'], 'A reserve seen is a reserve shelled.'],
    ]],
    ['Resolved: the strongest defence is the one that holds its foremost line at all costs.', [
      ['What happens to a defence whose foremost line is broken and has nothing behind it?', ['The enemy is through, and there is no second position to stop him', 'The reserve appears automatically', 'Nothing, if the line was strong'], 'One line is one bolt.'],
      ['What is the forward post\'s real task?', ['To watch, warn and delay, then fall back on the main position', 'To die in place', 'To attack'], 'It buys time and information for the main position.'],
    ]],
    [['What is the purpose of a reserve in defence?', ['To move to the threatened point and counter-attack', 'To guard the baggage', 'To replace the forward posts at night'], 'It is held back to meet the danger where it comes.'],
     ['Why is an attacker weakest at a river crossing?', ['His force is divided and crowded at the ford', 'His guns cannot fire', 'He has no maps'], 'Crossing breaks up his formation.']]),
  S('Reconnaissance and screening', [
    'An army that cannot see is an army that guesses. Reconnaissance goes out to find the enemy: where he is, how strong, which way he moves. The screen stands between the two armies and keeps the enemy\'s eyes from seeing your own.',
    'A patrol\'s report is worth only as much as its honesty and its detail. Where, when, how many, doing what: a report that says "enemy cavalry, many" tells the commander nothing he can act on. Write the hour, the place, the number counted, and say plainly what you did not see.',
    'The cavalry screen rides ahead and on the flanks, driving off the enemy\'s patrols and sending back word. Its business is not to win a fight but to keep the commander informed and the enemy blind.',
  ], 'Reading: reconnaissance finds the enemy; the screen blinds him; reports give place, time, strength and action.',
    ['Your patrol sees dust on the road ahead and hears hooves, but cannot count the riders before it must turn back. How should the report read?', [
      ['"Enemy cavalry in great strength approaching."', 'You did not count them, and "great strength" is your fear speaking. A commander who acts on it may retreat from a troop of twenty.', 'It sounds urgent, which is good.'],
      ['"Dust and hoofbeats on the north road at the fourth hour; numbers not seen; withdrew unseen."', 'Exactly. It says what was observed, when and where, and admits what was not. The commander can judge it.', 'But it sounds thin.'],
      ['Say nothing until the enemy is confirmed.', 'Silence is the worst report. The commander needs the warning even when it is incomplete, so long as it is honest about what is missing.', 'Better safe than wrong.'],
    ], 1],
    ['Reports arrive: (1) a vedette saw enemy guns crossing the east bridge at dawn; (2) a deserter says the enemy will attack tomorrow; (3) a farmer says soldiers took his horses last night.', [
      ['Which report is the most reliable on its own?', ['The vedette\'s, because he saw it himself and gives time and place', 'The deserter\'s', 'The farmer\'s'], 'A trained observer reporting what he saw, with time and place, is the firmest single source.'],
      ['How should the deserter\'s claim be treated?', ['As a possibility to be checked against other reports', 'As certain', 'As certainly false'], 'A deserter may be truthful, mistaken or planted; corroborate him.'],
    ]],
    ['Resolved: a screening force should seek battle whenever it meets the enemy\'s patrols.', [
      ['What is the screen\'s purpose?', ['To keep the enemy from seeing our army and to report on his', 'To defeat his cavalry', 'To capture prisoners'], 'Information and concealment, not victory.'],
      ['When might a screen fight?', ['When it must drive off enemy patrols to keep them from seeing', 'Whenever it is stronger', 'Never'], 'Fighting is a means to keep the enemy blind.'],
    ]],
    [['What four things should a patrol report give?', ['Where, when, how many, and what they were doing', 'The weather, the road, the hour and the names', 'Only the enemy\'s strength'], 'Place, time, strength and action.'],
     ['What is the task of a cavalry screen?', ['To hide our army and watch the enemy', 'To charge the enemy\'s centre', 'To guard the baggage'], 'It blinds the enemy and informs the commander.']]),
  S('Feint and main effort', [
    'The attack succeeds where the defender is weakest, and the attacker\'s art is to make him weak where the blow will fall. A feint is an attack made to be believed: it must look real enough that the defender sends his reserve to meet it.',
    'The main effort is where you mean to win. It gets the best troops, the most guns, and the commander\'s own eye. Everything else in the plan, the feint included, exists to serve it.',
    'Timing is everything. Strike the feint early enough that the reserve marches away, but not so early that the defender sees through it and brings the reserve back. Then the main effort falls on the thinned line.',
  ], 'Reading: the feint must look real; the main effort gets the best troops and guns; timing draws the reserve away.',
    ['Your feint on the left has drawn the enemy reserve, but your main effort on the right is not yet ready; the guns are still coming up. Do you launch the feint harder or wait?', [
      ['Launch the feint harder, so the enemy stays fixed on the left.', 'A feint pressed too hard becomes a real attack that spends the troops you need elsewhere, and if it breaks through by accident the plan is lost in confusion.', 'But it keeps them busy.'],
      ['Hold the feint at its present weight and bring the guns up before the main effort.', 'Yes. The feint has done its work by drawing the reserve; now the main effort must be ready before that reserve returns.', 'And if the reserve comes back first?'],
      ['Switch the main effort to the left, since the feint is going well.', 'Changing the main effort mid-battle throws away the preparation on the right and asks tired troops to do the decisive work.', 'It is flexible, though.'],
    ], 1],
    ['Orders: the left wing demonstrates against the enemy\'s bridgehead at dawn; the right wing, with two-thirds of the guns, attacks the ridge at the second hour.', [
      ['Which is the main effort?', ['The right wing\'s attack on the ridge', 'The left wing\'s demonstration', 'Neither'], 'It has two-thirds of the guns and is meant to decide the battle.'],
      ['Why does the demonstration begin at dawn, before the main attack?', ['To draw the enemy\'s reserve to the bridgehead before the ridge is struck', 'Because dawn is cooler', 'To test the guns'], 'The feint must move the reserve before the main effort falls.'],
    ]],
    ['Resolved: a feint that is not pressed home is wasted.', [
      ['What makes a feint succeed?', ['That the enemy believes it and moves his reserve', 'That it captures ground', 'That it destroys enemy troops'], 'Belief, not conquest, is the feint\'s aim.'],
      ['What is the danger of pressing a feint too hard?', ['It spends troops needed for the main effort', 'It reveals the plan always', 'It tires the horses'], 'The feint serves the main effort; it must not consume it.'],
    ]],
    [['What is a feint?', ['An attack made to be believed, to draw the enemy\'s reserve', 'A retreat', 'The main attack'], 'It deceives the defender about where the blow will fall.'],
     ['Where does the main effort receive priority?', ['In the best troops and most guns', 'In the baggage', 'Nowhere in particular'], 'It is where you mean to win.']]),
  S('Fire and movement', [
    'Fire without movement pins an enemy but does not defeat him; movement without fire exposes men to be shot down. Fire and movement joins the two: one part of the force shoots so that the other can move.',
    'Bounding by sections is the drill. One section fires from cover while the next runs forward to the next cover, drops, and opens fire in turn. The moving section is never in the open without fire to keep the enemy\'s heads down.',
    'The danger is the pause. A section that reaches cover and does not fire leaves its neighbour to move under aimed shots. Every bound ends with fire, and every rush is short enough to be covered.',
  ], 'Reading: one element fires while the other moves; bounding by sections; every bound ends with fire.',
    ['In an exercise your section reaches cover but its corporal orders it to rest before opening fire, while the next section is already rising to move. What is wrong?', [
      ['Nothing; the men need breath after the rush.', 'Breath matters, but the next section is about to move. If your section is not firing, it moves under aimed fire.', 'They did run hard.'],
      ['The section must open fire at once so the next bound is covered.', 'Yes. Every bound ends with fire; the rest comes when the neighbour is down and firing.', 'The corporal will not like being told.'],
      ['The next section should wait until yours is ready.', 'That leaves both sections still and the enemy free to aim. The rhythm of bounding depends on each section taking up fire as it arrives.', 'It is safer to wait.'],
    ], 1],
    ['A field slopes up to a stone wall held by the enemy. There are three folds of ground between your start line and the wall.', [
      ['How should the advance be made?', ['By bounds from fold to fold, one section firing while the other moves', 'In one rush from the start line', 'By waiting for dark'], 'Each fold is cover for the next bound, and fire covers each rush.'],
      ['Where should the covering section be placed?', ['Where it can see the wall and fire on it while the others move', 'Behind the moving section', 'At the baggage'], 'Covering fire must bear on the enemy position.'],
    ]],
    ['Resolved: in the attack, speed matters more than covering fire.', [
      ['What happens to men who move quickly without covering fire?', ['They are shot down in the open', 'They surprise the enemy always', 'They tire less'], 'Speed without fire is exposure.'],
      ['When can speed be decisive?', ['When the enemy is already pinned by fire or surprised', 'Always', 'Never'], 'Speed serves when fire has done its work.'],
    ]],
    [['What is the principle of fire and movement?', ['One part fires so the other can move', 'Everyone fires at once', 'Everyone moves at once'], 'The two support each other.'],
     ['What must a section do when it reaches cover in a bound?', ['Open fire to cover the next section\'s move', 'Rest', 'Withdraw'], 'Every bound ends with fire.']]),
  S('Night operations', [
    'Night takes away the eye and gives it to whoever has prepared. Distances shrink, sounds carry, and a company that loses direction wanders into its own lines or the enemy\'s.',
    'Preparation is done by day: the route walked or studied, the forming-up place marked, the signals agreed. At night orders are given in whispers, lights are hidden, and direction is kept by compass, by a guide who knows the ground, and by landmarks that can be felt or seen against the sky.',
    'Signals must be few and unmistakable: a covered lamp flashed twice, a bird call, a tug on a cord. A signal that can be confused is worse than none, for it moves men the wrong way.',
  ], 'Reading: prepare by day; keep direction by compass, guide and skyline; few, unmistakable signals.',
    ['Your company must form up at night in a wood. One officer proposes white armbands so the men can see each other; another objects that the enemy may see them too. What do you decide?', [
      ['White armbands; control of the company matters most.', 'Control matters, but armbands visible to your men are visible to a sentry. You can keep touch by file and by hand without showing white.', 'How else will they see each other?'],
      ['No armbands; keep touch by files, and mark only the guides with something seen from close behind.', 'Yes. You keep the company together without giving the enemy a light to aim at.', 'The men will stumble.'],
      ['Lamps on every man, shaded.', 'Shaded lamps still leak light when men turn, and thirty lamps are thirty chances of discovery.', 'Shaded is safe enough.'],
    ], 1],
    ['A night march: compass bearing 040 degrees from the mill to the crossroads, then a lane north to the orchard forming-up place. Signals: one flash, halt; two flashes, move on.', [
      ['How is direction kept on the first leg?', ['By compass bearing 040, checked against the skyline', 'By following the loudest officer', 'By the stars alone'], 'The compass gives the bearing; the skyline confirms it.'],
      ['A guide flashes twice, but some men halt. What went wrong?', ['The signals were not learned or not unmistakable in the dark', 'The compass failed', 'The lane was blocked'], 'Signals must be agreed and practised by day.'],
    ]],
    ['Resolved: night attacks favour the attacker.', [
      ['What advantage does night give the attacker?', ['Concealment in the approach', 'Better aim', 'Easier control'], 'Darkness hides movement.'],
      ['What disadvantage does it bring?', ['Loss of direction and control', 'Stronger defenders always', 'Slower guns'], 'Darkness hides friends as well as foes.'],
    ]],
    [['When is a night operation prepared?', ['By day, walking or studying the route', 'At the moment of starting', 'After midnight'], 'Preparation by daylight prevents confusion in the dark.'],
     ['What makes a good night signal?', ['It is few, agreed and unmistakable', 'It is loud', 'It is bright'], 'A confused signal moves men the wrong way.']]),
  S('The combined arms', [
    'Infantry can take ground but cannot break a wall; guns can break a wall but cannot hold it; horse can pursue but cannot storm a trench. Each arm is strong where another is weak, and the art is to make them work as one.',
    'The guns open to silence the enemy\'s guns and shake his line; the infantry advances under that cover and takes the position; the horse follows to turn retreat into rout. If any arm acts alone or out of time, the others are wasted.',
    'Coordination needs a common plan, a common clock, and signals that all three understand. The commander of the combined force must know what each arm can and cannot do, and never ask one to do the work of another.',
  ], 'Reading: each arm covers another\'s weakness; guns, then infantry, then horse; a common plan and clock.',
    ['At the sand table the guns have not yet silenced the enemy battery, but the infantry commander wants to advance on time because the plan says so. What should the combined commander decide?', [
      ['Advance on time; the plan is the plan.', 'A timetable serves coordination, but sending infantry against an unsilenced battery spends them for nothing. The plan\'s purpose is the combined effect, not the clock.', 'But delay upsets the horse.'],
      ['Hold the infantry until the guns have dealt with the battery, and tell the horse.', 'Yes. The arms serve each other; the infantry moves when the guns have made movement possible.', 'The enemy may reinforce.'],
      ['Send the horse first to take the battery.', 'Horse cannot storm guns in position; that asks one arm to do another\'s work.', 'Horse are fast.'],
    ], 1],
    ['A plan: guns bombard the redoubt from the first to the second hour; infantry assault at the second hour; cavalry wait behind the left wood to pursue.', [
      ['What is the infantry\'s task?', ['To assault and take the redoubt under the guns\' cover', 'To pursue the enemy', 'To silence the battery'], 'Infantry takes and holds ground.'],
      ['When should the cavalry move?', ['When the redoubt falls and the enemy retreats', 'At the first hour', 'Never'], 'Horse turns retreat into rout.'],
    ]],
    ['Resolved: the arm that wins battles is the infantry.', [
      ['Why can infantry not win alone against a fortified position?', ['It cannot break walls or silence guns by itself', 'It is too slow', 'It lacks courage'], 'Guns break what infantry cannot.'],
      ['What does the claim get right?', ['Infantry takes and holds the ground at the end', 'Nothing', 'Infantry does everything'], 'Holding ground is infantry\'s part, but not the whole.'],
    ]],
    [['Why are arms combined?', ['Each is strong where another is weak', 'To make larger armies', 'For parades'], 'They cover each other\'s weaknesses.'],
     ['What is the cavalry\'s usual part after a position falls?', ['Pursuit of the retreating enemy', 'Holding the position', 'Bombardment'], 'Horse pursues.']]),
  S('Battles studied: why the ridge was held', [
    'To study a battle is to ask why it went as it did, not merely who won. Take the holding of the ridge: the defenders were fewer, yet they held. Was it the ground, the timing, the enemy\'s mistakes, or the steadiness of the men?',
    'Read the accounts against each other. The victor\'s dispatch praises his own dispositions; the loser\'s blames the weather; a junior officer\'s letter says the reserve arrived late because the road was cut. Each saw part.',
    'The cost matters as much as the result. A ridge held at the price of the reserve may be a ridge that cannot be held tomorrow. Judge the battle by what it left behind.',
  ], 'Reading: ask why, compare accounts, and weigh the cost.',
    ['The victor\'s dispatch says the ridge was held by superior dispositions; a junior\'s letter says the enemy attacked piecemeal because their guides lost the way. Which do you believe?', [
      ['The dispatch; the commander saw the whole field.', 'The commander saw much, but he also writes to be read by his superiors. Rank is not the same as disinterest.', 'He was there.'],
      ['Neither alone; test both against the orders, the times and other letters.', 'Yes. Each account is evidence about its writer as well as the battle.', 'That takes a long time.'],
      ['The junior; he had no reason to lie.', 'A junior saw one part and may not know why orders were given. His letter is valuable but not final.', 'He was closer to the fighting.'],
    ], 1],
    ['Three sources: the dispatch ("our reserve held the crest"), a casualty return (the reserve lost a third), and an enemy order (attack in two columns, one delayed).', [
      ['What does the enemy order suggest?', ['The attack came in piecemeal, easing the defence', 'The enemy had more men', 'The reserve fled'], 'One column delayed means the attacks did not fall together.'],
      ['What does the casualty return add?', ['The ridge was held at a heavy cost to the reserve', 'The reserve was fresh', 'The dispatch is false'], 'Cost must be weighed with the result.'],
    ]],
    ['Resolved: a battle is best judged by who held the ground at the end.', [
      ['What does holding the ground not tell you?', ['What it cost, and whether it can be held next', 'Who commanded', 'Where it was'], 'Cost and consequence matter.'],
      ['What else should be examined?', ['The causes: ground, timing, mistakes and the state of the forces', 'Only the weather', 'Only numbers'], 'Why it went as it did.'],
    ]],
    [['Why compare several accounts of a battle?', ['Each writer saw part and has his own interest', 'To find the longest', 'Because one is always false'], 'Accounts are evidence about writers too.'],
     ['What must be weighed besides the result?', ['The cost', 'The weather only', 'The uniforms'], 'A costly victory may weaken the victor.']]),
]};

BANK['mc:eng'] = { inst: 'the Military College', field: 'military engineering and artillery', sessions: [
  S('Surveying and levelling', [
    'The engineer builds nothing true without measuring first. The theodolite measures angles, horizontal and vertical; the chain measures distance along the ground; the level finds the difference in height between two points.',
    'Levelling begins from a benchmark, a point of known height. The staff is read at the benchmark, then at the next point; the difference of the readings is the rise or fall. Carry the level forward, and the heights of a whole road can be found.',
    'Every measurement carries error. Check by closing the survey: return to the start, and see whether the figures agree. A survey that does not close has a mistake somewhere, and the engineer finds it before anyone builds on it.',
  ], 'Reading: theodolite for angles, chain for distance, level and staff for heights; close the survey to check.',
    ['Your levelling returns to the benchmark and disagrees by half a foot. The road must be set out tomorrow. What do you do?', [
      ['Accept it; half a foot is small.', 'Half a foot at the start becomes more along the road, and drainage depends on small falls. An error found must be found out.', 'It is only half a foot.'],
      ['Re-run the levelling to find where the error entered.', 'Yes. A survey that does not close has a mistake, and it is cheaper to find it now than after the road is cut.', 'We may miss tomorrow.'],
      ['Split the difference and carry on.', 'Adjusting without knowing the cause hides the mistake rather than correcting it.', 'It is a compromise.'],
    ], 1],
    ['Level readings: benchmark 4.2 ft; point A 2.7 ft; point B 5.0 ft.', [
      ['Is point A higher or lower than the benchmark?', ['Higher, by 1.5 ft', 'Lower, by 1.5 ft', 'The same'], 'A smaller staff reading means the ground is higher.'],
      ['How much does the ground fall from A to B?', ['2.3 ft', '1.5 ft', '0.8 ft'], '5.0 minus 2.7 is 2.3 ft.'],
    ]],
    ['Resolved: a careful engineer need not check his survey by closing it.', [
      ['What does closing a survey reveal?', ['Accumulated error or a mistake', 'The height of the benchmark', 'The weather'], 'Returning to the start tests the whole.'],
      ['When is care alone insufficient?', ['Always, because even careful readings carry small errors', 'Never', 'Only in rain'], 'Error is part of measurement.'],
    ]],
    [['What does a theodolite measure?', ['Angles', 'Weights', 'Depths of rivers'], 'Horizontal and vertical angles.'],
     ['What is a benchmark?', ['A point of known height', 'A mark on a map only', 'A tool'], 'Levelling starts from it.']]),
  S('Pontoon bridges', [
    'A pontoon bridge floats on boats. Its strength depends on the load it must carry, the current that pushes against it, and the spacing of the boats that hold it up.',
    'Heavy loads need boats closer together; a strong current needs the boats pointed upstream and well anchored, and the bridge held by cables to the banks. Too few boats, and the roadway dips under the guns; too many, and the current presses on a wall of hulls.',
    'The engineer reckons before he builds: the weight of a gun and its team, the speed of the stream, the rise of the river after rain. Then he sets the spacing and the anchors to match.',
  ], 'Reading: load, current and spacing; anchors and cables; reckoning before building.',
    ['The river has risen overnight and runs faster. Your pontoon bridge was built for the summer stream, and a battery must cross today. What do you do?', [
      ['Send the battery across quickly before the river rises more.', 'Speed does not reduce the load or the current\'s push. A bridge built for a slower stream may fail under guns in a faster one.', 'The battery is needed.'],
      ['Check the anchors and cables, add boats or strengthen the upstream moorings, and cross guns at wider intervals.', 'Yes. You match the bridge to the new current and reduce the load on it at any moment.', 'That takes time.'],
      ['Wait for the river to fall.', 'Waiting may be right if the bridge cannot be strengthened, but first find out whether it can.', 'It is safest.'],
    ], 1],
    ['A bridge of 12 boats spans 180 paces. A heavier gun is to cross.', [
      ['What spacing do the boats have?', ['About 15 paces', 'About 12 paces', 'About 20 paces'], '180 divided by 12 is 15.'],
      ['What change suits the heavier gun?', ['Closer spacing, by adding boats', 'Wider spacing', 'No change'], 'More boats share a heavier load.'],
    ]],
    ['Resolved: the strength of a pontoon bridge depends only on the number of boats.', [
      ['What else governs its strength?', ['The current, the anchors and the spacing', 'Its colour', 'The time of day'], 'The stream pushes on the bridge.'],
      ['Why does spacing matter?', ['It decides how the load is shared among the boats', 'It decides the colour', 'It does not'], 'Closer boats share heavier loads.'],
    ]],
    [['What holds up a pontoon bridge?', ['Boats', 'Stone piers', 'Ropes alone'], 'It floats on boats.'],
     ['Why are boats pointed upstream?', ['To meet the current cleanly', 'For appearance', 'To go faster'], 'The current presses less on a bow than a side.']]),
  S('Field fortification', [
    'The field work protects the man who shoots and slows the man who attacks. The parapet stops shot; the ditch in front makes the attacker climb; the redan, a work with two faces meeting in a point toward the enemy, lets its defenders fire along each other\'s front.',
    'Earth is the soldier\'s armour in the field. A parapet thick enough to stop a cannon ball is thick indeed, and it is dug from the ditch, so that the digging makes both the protection and the obstacle.',
    'A work is only as good as its fire. Trace it so that every approach is seen and shot at, and so that neighbouring works cover each other\'s ditches.',
  ], 'Reading: parapet, ditch, redan; earth dug from the ditch; flanking fire.',
    ['Your redan is well built, but its ditch cannot be seen from the work itself or from its neighbours. Is it finished?', [
      ['Yes; the parapet and ditch are sound.', 'A ditch the defenders cannot see is a sheltered place for the attacker to gather. The work must see its own ditch.', 'The enemy still has to climb.'],
      ['No; arrange flanking fire along the ditch from the faces or a neighbouring work.', 'Yes. The ditch is an obstacle only while it is under fire.', 'Flanking takes more digging.'],
      ['Fill the ditch so nobody can hide in it.', 'Filling removes the obstacle as well as the shelter.', 'Then nobody hides.'],
    ], 1],
    ['A plan of a redan: two faces meeting toward the enemy, a ditch in front, open at the rear.', [
      ['Where does the earth for the parapet come from?', ['The ditch', 'The rear', 'A quarry far off'], 'Digging the ditch raises the parapet.'],
      ['Why is the rear left open?', ['So the defenders can be reinforced or withdraw, and the enemy cannot use it if taken', 'Because earth ran out', 'For drainage'], 'An open gorge lets friends in and denies the enemy a closed fort.'],
    ]],
    ['Resolved: the deeper the ditch, the stronger the work.', [
      ['What must accompany a deep ditch?', ['Fire along it', 'A higher flag', 'More men behind'], 'An unseen ditch shelters the attacker.'],
      ['What else makes a work strong?', ['Its trace, so that approaches are covered and works support each other', 'Its depth alone', 'Its age'], 'Fire and mutual support.'],
    ]],
    [['What is a redan?', ['A field work with two faces meeting in a point toward the enemy', 'A bridge', 'A gun'], 'Its faces flank each other.'],
     ['What is the parapet\'s purpose?', ['To protect the defenders from shot', 'To store powder', 'To mark the line'], 'It stops shot.']]),
  S('Range, elevation and the fall of shot', [
    'A gun throws its shot in a curve. The farther the target, the higher the muzzle must be raised: that is elevation. The charge decides how hard the shot is thrown, and the elevation decides where it falls.',
    'The first rounds are ranging shots. If the shot falls short, raise the elevation; if it falls over, lower it. Bracket the target between a short and an over, then halve the difference until the shots fall on it.',
    'Wind, worn barrels and damp powder all move the fall of shot. The gunner watches where each round falls and corrects, rather than trusting the table alone.',
  ], 'Reading: elevation and charge; ranging by bracketing; correcting for wind and wear.',
    ['Your first round falls short, the second, with more elevation, falls over. A junior gunner wants to fire the third at the same elevation as the second, hoping for luck. What do you order?', [
      ['The same elevation as the second.', 'Repeating an elevation known to be over wastes the round. The target lies between the two.', 'It might drift on.'],
      ['An elevation halfway between the first and the second.', 'Yes. That is bracketing: halve the difference until the shot falls on the target.', 'It may still miss.'],
      ['Change the charge instead.', 'Changing the charge adds a new variable when elevation alone can finish the ranging.', 'Charge matters too.'],
    ], 1],
    ['Ranging log: round 1 short 80 paces; round 2 over 40 paces; round 3 short 20 paces.', [
      ['Where is the target, relative to round 3\'s fall?', ['Beyond it, within 40 paces', 'Short of it', 'At it'], 'Round 3 fell short and round 2 fell over, so the target is between.'],
      ['What should round 4 do?', ['Raise elevation slightly to split the remaining bracket', 'Lower elevation', 'Change target'], 'Halve the difference again.'],
    ]],
    ['Resolved: once the range is found from the table, correction is unnecessary.', [
      ['What moves the fall of shot away from the table?', ['Wind, worn barrels and damp powder', 'The colour of the shot', 'The time of year only'], 'Conditions vary.'],
      ['How does the gunner correct?', ['By watching where each round falls', 'By asking the infantry', 'By changing guns'], 'Observation guides correction.'],
    ]],
    [['What is elevation?', ['The angle at which the muzzle is raised', 'The weight of the shot', 'The height of the gun'], 'It sets where the shot falls.'],
     ['What is bracketing?', ['Getting a short and an over, then halving the difference', 'Firing two guns together', 'Cleaning the barrel'], 'It finds the range.']]),
  S('Roads, gabions and fascines', [
    'An army moves on its roads, and in wet country a road sinks under guns. The corduroy road lays logs side by side across the mud, so the wheels run on timber instead of mire.',
    'Gabions are wicker baskets filled with earth, set in rows to make a parapet quickly; fascines are bundles of brushwood used to fill ditches, line trenches and firm soft ground.',
    'The engineer\'s reckoning is always materials, time and hands. How many gabions for a battery? How many men to cut and carry the brush? A work that cannot be finished before the enemy comes is a work not worth beginning.',
  ], 'Reading: corduroy roads over mud; gabions and fascines; materials, time and hands.',
    ['You must protect a battery by morning. Gabions would be strong but the wicker cannot be made in time; fascines are ready now but less solid. Which do you choose?', [
      ['Gabions; strength matters most.', 'Strength that arrives after the enemy does not protect anyone. The work must be finished in time.', 'But fascines are weak.'],
      ['Fascines, built now, improved later if time allows.', 'Yes. A finished lesser work beats an unfinished better one.', 'The battery will complain.'],
      ['Nothing, and move the battery.', 'Moving may be right, but if the battery must stay, some protection is better than none.', 'Moving is simpler.'],
    ], 1],
    ['Estimate: a battery needs 60 gabions; each takes 3 men an hour to make and fill; 30 men are available; 5 hours remain.', [
      ['How many gabions can be made?', ['50', '60', '30'], '30 men make 10 an hour, times 5 hours is 50.'],
      ['What follows?', ['The work falls short; use fascines for part or bring more men', 'The work will be finished', 'Gabions are unnecessary'], '50 is fewer than 60.'],
    ]],
    ['Resolved: the engineer should always build the strongest work.', [
      ['What limits the strongest work?', ['Time, materials and hands', 'Nothing', 'The weather only'], 'The reckoning.'],
      ['When is a lesser work better?', ['When it can be finished before it is needed', 'Never', 'Always'], 'Finished beats unfinished.'],
    ]],
    [['What is a corduroy road?', ['Logs laid side by side across mud', 'A paved city street', 'A rope bridge'], 'Wheels run on timber.'],
     ['What is a gabion?', ['A wicker basket filled with earth', 'A bundle of brushwood', 'A type of gun'], 'Gabions make parapets quickly.']]),
  S('Siege approaches and the breach', [
    'A fortress is not stormed across open ground if it can be approached under cover. The besieger digs parallels, trenches running across the front, and from them pushes saps forward in zigzags toward the walls.',
    'Batteries are placed in the later parallels to breach the wall. The breach must be wide enough to storm and its rubble climbable; guns fire low at the wall\'s foot so that the masonry falls outward into a slope.',
    'Each step costs time and lives, and the commander weighs a long siege against a hasty assault. The engineer\'s approaches make the assault possible at a price the army can bear.',
  ], 'Reading: parallels and zig-zag saps; breaching batteries firing low; weighing siege against assault.',
    ['The breach is made, but the rubble lies steep and loose. The infantry commander wants to storm at once; the engineer asks for a day to improve the slope. What do you advise?', [
      ['Storm at once; delay lets the defenders repair.', 'A steep, loose breach slows the stormers under fire and may cost more than a day\'s repair would.', 'Surprise matters.'],
      ['Take the day to make the breach climbable, and prevent repair by fire.', 'Yes. The assault should go in when the ground lets it succeed, while fire stops the defenders mending the wall.', 'They may sortie.'],
      ['Abandon the breach and attack elsewhere.', 'Throwing away a breach already paid for needs a strong reason.', 'Another face may be weaker.'],
    ], 1],
    ['Siege plan: first parallel at 600 paces, second at 300, breaching battery in the second, saps in zigzags between.', [
      ['Why do the saps zigzag?', ['So the enemy cannot fire straight along them', 'To make them longer', 'For drainage'], 'A straight trench toward the walls would be swept by fire.'],
      ['Why is the breaching battery in the second parallel?', ['It is close enough to batter the wall effectively', 'It is safer there', 'It is nearer the camp'], 'Breaching needs close range.'],
    ]],
    ['Resolved: a fortress should be taken by assault rather than siege.', [
      ['What does a hasty assault cost?', ['Heavy losses against walls and fire', 'Nothing', 'Only powder'], 'Open assault against fortification is costly.'],
      ['When might assault be right?', ['When the defenders are weak or time is pressing', 'Always', 'Never'], 'Circumstances decide.'],
    ]],
    [['What is a parallel in a siege?', ['A trench running across the front of the fortress', 'A road to the camp', 'A type of gun'], 'Approaches start from parallels.'],
     ['Where do breaching guns aim?', ['Low, at the foot of the wall', 'At the top of the wall', 'Over the fortress'], 'The wall falls outward into a slope.']]),
]};

// ================================================================ Military College: constitution & intelligence
BANK['mc:const'] = { inst: 'the Military College', field: 'constitutional law and history', sessions: [
  S('The Constitution of the Republic', [
    'A constitution is the law that makes the other laws possible. It says who may govern, how they are chosen, what they may do and what they may never do, and it binds the governors as much as the governed.',
    'Read each article for what it settles. One settles how the Congress is composed; another, how the executive is chosen and what it commands; another, how the courts judge. Where an article is silent, the silence is often deliberate.',
    'The officer swears to the Constitution, not to a person. That oath is the reason a soldier may refuse an order that the Constitution forbids, and the reason he must obey one that it permits even when he dislikes it.',
  ], 'Reading: a constitution binds governors; read each article for what it settles; the officer\'s oath is to the Constitution.',
    ['An officer receives an order from a superior to disperse a lawful assembly of citizens petitioning the Congress. The superior insists. What does the oath require?', [
      ['Obey; discipline requires it, and responsibility lies with the superior.', 'Discipline is owed within the law. An order to violate the rights the Constitution protects does not become lawful because a superior gives it.', 'But refusing risks a court-martial.'],
      ['Decline to carry it out, state the constitutional ground, and report through the proper channel.', 'Yes. The oath is to the Constitution before any person, and the refusal must itself be lawful and accountable.', 'The superior may retaliate.'],
      ['Obey now and complain afterwards.', 'Afterwards the assembly has already been dispersed. A wrong done cannot be undone by a later complaint.', 'At least discipline holds.'],
    ], 1],
    ['An extract: "The Congress shall consist of two chambers... No money shall be drawn from the treasury but by appropriation made by law."', [
      ['What does the second sentence settle?', ['That spending public money requires a law passed by the Congress', 'That the treasury may spend freely', 'That courts control spending'], 'Appropriation by law puts the purse in the legislature\'s hands.'],
      ['The executive wishes to fund a new regiment without an appropriation. What follows?', ['It cannot lawfully draw the money without the Congress', 'It may, as commander', 'It may if the courts agree'], 'The clause binds the executive.'],
    ]],
    ['Resolved: a constitution is only a set of political customs.', [
      ['What distinguishes a constitution from custom?', ['It is binding law that limits government and can be enforced', 'It is older', 'It is written in formal language'], 'It binds and can be enforced.'],
      ['Do customs matter at all?', ['Yes; practice fills gaps, but cannot override the text', 'No', 'They override the text'], 'Custom supplements but does not repeal.'],
    ]],
    [['To whom does the officer swear?', ['The Constitution', 'The commanding general personally', 'The Congress alone'], 'To the Constitution before any person.'],
     ['What does a constitution settle?', ['Who governs, how they are chosen, and the limits of their power', 'The price of grain', 'Military tactics'], 'It is the law that orders government.']]),
  S('How a bill becomes law', [
    'A bill begins as a proposal and becomes law only by passing through every stage the Constitution and the rules require. It is read, sent to committee, debated, amended, voted on, and sent to the other chamber to do the same.',
    'The committee is where a bill is examined closely: witnesses heard, figures checked, wording tested. Many bills die there, and that is not always a failure; some deserve to.',
    'When both chambers have agreed the same text, it goes for assent. If assent is refused, the chambers may reconsider, and the Constitution says whether and how they may override the refusal.',
  ], 'Reading: reading, committee, debate, vote; the other chamber; assent and reconsideration.',
    ['A popular bill is rushed through without committee so that it passes before the recess. Its supporters say the people demand it. Is speed a good reason to skip committee?', [
      ['Yes; the people\'s will should not wait on procedure.', 'Procedure is how the people\'s will is tested and made workable. A bill not examined may do harm its supporters never intended.', 'Delay can kill good bills.'],
      ['No; committee scrutiny is where defects are found, and urgency can be met by a shorter but real examination.', 'Yes. Speed and scrutiny can both be served; skipping scrutiny serves neither well.', 'Opponents may use committee to stall.'],
      ['Yes, if both chambers agree to skip it.', 'Agreement to skip examination does not supply the examination.', 'Consensus is enough.'],
    ], 1],
    ['A bill\'s history: introduced in the lower chamber, amended in committee, passed; amended differently by the upper chamber; returned.', [
      ['What must happen before the bill can go for assent?', ['Both chambers must agree on the same text', 'The lower chamber must insist', 'The courts must review it'], 'Assent is given to one agreed text.'],
      ['What is the committee\'s role?', ['To examine the bill closely and propose amendments', 'To give assent', 'To enforce the law'], 'Detailed scrutiny.'],
    ]],
    ['Resolved: the stages of lawmaking are obstacles to good government.', [
      ['What do the stages provide?', ['Scrutiny, debate and agreement between the chambers', 'Delay only', 'Secrecy'], 'They test and improve bills.'],
      ['Can stages be abused?', ['Yes, to obstruct; the remedy is better practice, not abolition', 'No', 'Yes, so abolish them'], 'Abuse does not make the stages useless.'],
    ]],
    [['Where is a bill examined in detail?', ['In committee', 'At assent', 'In the courts'], 'Committees scrutinise.'],
     ['What must both chambers do before assent?', ['Agree the same text', 'Hold an election', 'Consult the army'], 'One agreed text goes for assent.']]),
  S('The separation of powers', [
    'Power gathered in one hand is power that can be abused without check. The Republic divides it: the Congress makes the law, the executive carries it out, and the courts judge disputes under it.',
    'The separation is not a wall but a balance. Each branch has means to check the others: the Congress holds the purse, the executive may refuse assent, the courts may judge whether an act is within the Constitution.',
    'For the officer, the separation means that the army serves the lawful executive under laws the Congress has made, and answers to courts when it breaks them.',
  ], 'Reading: legislative, executive and judicial powers; checks between them; the army under law.',
    ['A minister argues that in an emergency the executive should make laws itself, since the Congress is slow. How should a constitutional officer think about this?', [
      ['Agree; emergencies require speed.', 'Speed is real, but an executive that makes law and enforces it holds both powers, and emergencies have a way of lasting.', 'The Congress can ratify later.'],
      ['Look for what the Constitution and existing laws already allow in emergency, and keep lawmaking with the Congress.', 'Yes. Emergencies are met within the constitutional order, not by setting it aside.', 'That may be slow.'],
      ['Leave it to the courts to decide later.', 'Later may be too late, and the officer must act lawfully now.', 'Courts are neutral.'],
    ], 1],
    ['Three acts: (1) the Congress votes funds for the army; (2) a court sets aside an order as beyond the law; (3) the executive refuses assent to a bill.', [
      ['Which act is a check held by the Congress?', ['The vote of funds', 'The court\'s ruling', 'The refusal of assent'], 'The purse is the legislature\'s check.'],
      ['Which branch judges disputes under the law?', ['The courts', 'The executive', 'The army'], 'Judicial power.'],
    ]],
    ['Resolved: separation of powers makes government weaker, and weakness is its only effect.', [
      ['What does separation prevent?', ['The abuse of unchecked power', 'All delay', 'Elections'], 'Checks restrain abuse.'],
      ['Is there a cost?', ['Yes, slower decisions; the cost buys liberty', 'No', 'Yes, so abolish it'], 'Deliberation has a price.'],
    ]],
    [['Which branch makes the law?', ['The Congress', 'The courts', 'The army'], 'Legislative power.'],
     ['What is the purse as a check?', ['The Congress\'s control of public money', 'A court\'s ruling', 'An executive order'], 'Funding controls the executive.']]),
  S('Civil authority and the army', [
    'In a republic the army is the servant of the civil power, not its master. It acts under laws made by the Congress and under the direction of the lawful executive, and it does not decide the politics of the nation.',
    'When soldiers are called to aid the civil authority, they act in support of it: the magistrate asks, the law defines, and the soldier uses no more force than the task requires.',
    'History gives warnings on both sides: armies that turned on their governments, and governments that used armies against their own citizens unlawfully. The officer\'s duty is to keep the army within the law in either case.',
  ], 'Reading: the army serves civil authority under law; aid to the civil power; minimum force.',
    ['A magistrate asks troops to clear a street, and hints that a show of force against a rival party would help the coming election. What should the officer do?', [
      ['Comply; the magistrate is the civil authority.', 'Civil authority is obeyed within the law. A request to use the army for a party\'s election is not a lawful purpose.', 'Refusing offends the magistrate.'],
      ['Ask for the request and its legal basis in writing, and refuse any use of troops for party ends.', 'Yes. The army supports lawful civil authority and stays out of politics.', 'It may cause friction.'],
      ['Clear the street but avoid the rival party\'s quarter.', 'Partial compliance still lends the army to a political purpose.', 'A compromise.'],
    ], 1],
    ['A request from a town magistrate: troops to guard a bridge after floods, to assist constables, for three days.', [
      ['Is this a proper use of troops?', ['Yes, if authorised by law: aid to civil authority in a disaster', 'No, troops never aid towns', 'Only in wartime'], 'Disaster relief under law is proper aid.'],
      ['What limit applies to force used?', ['No more than the task requires', 'Whatever the magistrate wishes', 'None'], 'Minimum force.'],
    ]],
    ['Resolved: the army should obey civil authority without question.', [
      ['What qualifies obedience?', ['The order must be lawful', 'Nothing', 'The officer\'s politics'], 'Law bounds obedience.'],
      ['Why is the principle still important?', ['It keeps the army from ruling', 'It speeds orders', 'It saves money'], 'Civil supremacy.'],
    ]],
    [['Whom does the army serve in a republic?', ['The civil authority under law', 'Its own commanders alone', 'The strongest party'], 'Civil supremacy.'],
     ['How much force may be used in aid of the civil power?', ['No more than the task requires', 'As much as available', 'None ever'], 'Minimum force.']]),
  S('Military history: the river campaigns', [
    'The river campaigns turned on supply as much as on battle. An army marching along a river could be fed by boats; an army marching away from it had to carry everything, and starved or stopped.',
    'Crossings were the decisive points. Whoever held the bridges and fords could move freely and deny movement to the other; winter quarters were chosen where supplies could reach them and the enemy could not.',
    'Read the campaigns for the logistics behind the battles: the magazines, the barges, the roads frozen or flooded. The battle is the visible end of a long chain.',
  ], 'Reading: supply by river; crossings as decisive points; winter quarters and magazines.',
    ['A commander proposes to march away from the river to strike the enemy\'s rear, though the roads are thawing and the wagons are few. Is the bold plan sound?', [
      ['Yes; boldness wins campaigns.', 'Boldness without supply becomes a stranded army. The thaw and the shortage of wagons are facts, not fears.', 'Caution loses chances.'],
      ['Only if supply can be arranged for the march away from the river, or the march kept short.', 'Yes. The plan must be judged by the chain of supply behind it.', 'The enemy may escape.'],
      ['No; never leave the river.', 'That is too rigid; rivers are means, not rules. The question is supply.', 'The river is safe.'],
    ], 1],
    ['Campaign notes: magazines at the river port; barges bring flour weekly; the enemy holds the upper bridge; winter quarters chosen near the port.', [
      ['Why were winter quarters chosen near the port?', ['Supplies could reach them there', 'It was warmer', 'It was farther from the enemy'], 'Supply sustains an army through winter.'],
      ['Why did the upper bridge matter?', ['It controlled movement across the river', 'It was beautiful', 'It held the magazine'], 'Crossings decide movement.'],
    ]],
    ['Resolved: battles decide campaigns.', [
      ['What often decides campaigns before battle?', ['Supply, movement and the holding of crossings', 'Uniforms', 'Speeches'], 'Logistics.'],
      ['Do battles matter?', ['Yes, but as the end of a chain', 'No', 'Only battles matter'], 'Battles conclude what supply makes possible.'],
    ]],
    [['What did the river provide to armies marching along it?', ['Supply by boat', 'Protection from weather', 'Recruits'], 'Barges fed the army.'],
     ['Why were crossings decisive?', ['They controlled movement across the river', 'They were toll points', 'They were high ground'], 'Whoever held them moved freely.']]),
  S('Records and evidence', [
    'Records are kept so that what was done can be known afterwards. An order written down can be checked; an order remembered can be disputed. The Republic\'s business rests on records.',
    'To cite a record is to say where it is, who made it, and when. A claim without a citation asks to be believed on trust; a claim with one can be tested.',
    'Evidence must be read whole. A sentence taken from its paragraph may say the opposite of what the writer meant. The careful officer reads the page, not the line alone.',
  ], 'Reading: records preserve what was done; cite source, author and date; read in context.',
    ['A cadet quotes one sentence from an order to show the commander forbade an attack, but the next sentence allows it if the bridge is taken. What is wrong?', [
      ['Nothing; the sentence is genuine.', 'A genuine sentence can mislead when cut from its context. The record must be read whole.', 'It is in the order.'],
      ['The quotation is out of context and misrepresents the order.', 'Yes. Read the page, not the line alone.', 'Context is tedious.'],
      ['The order is unreliable.', 'The order is fine; the use of it is not.', 'Blame the record.'],
    ], 1],
    ['A footnote reads: "Order Book, 3rd Regiment, 14 March, entry 212."', [
      ['What does the citation let a reader do?', ['Find and check the record', 'Know it is true', 'Avoid reading it'], 'Citations make claims testable.'],
      ['What is missing if a claim says only "the records show"?', ['Where the record is, who made it and when', 'Nothing', 'The author\'s rank'], 'Citation requires specifics.'],
    ]],
    ['Resolved: a written record is always more reliable than a witness.', [
      ['When might a record mislead?', ['When it was written to deceive or read out of context', 'Never', 'When it is old'], 'Records can be partial.'],
      ['Why are records still valued?', ['They can be checked and do not change with memory', 'They are short', 'They are official'], 'They preserve and can be tested.'],
    ]],
    [['Why are records kept?', ['So that what was done can be known and checked afterwards', 'To fill archives', 'For decoration'], 'Accountability.'],
     ['What does citing a record require?', ['Where it is, who made it and when', 'Only its title', 'The reader\'s opinion'], 'Source, author, date.']]),
]};

BANK['mc:strategy2'] = { inst: 'the Military College', field: 'military intelligence', sessions: [
  S('The intelligence cycle', [
    'Intelligence is not a rumour collected but a process completed. The cycle begins with direction: the commander says what he needs to know. Without direction, collection wanders.',
    'Collection gathers from patrols, observers, prisoners, captured papers and open sources. Analysis turns what is gathered into understanding: what it means, how reliable it is, what follows. Dissemination puts the result in the hands of those who need it, in time to act.',
    'A cycle that stops before dissemination is a library; one that begins without direction is a fishing net dragged at random.',
  ], 'Reading: direction, collection, analysis, dissemination.',
    ['Your staff has collected a great deal, but nobody has told them what the commander needs for the coming operation. What is the first fault?', [
      ['Collection is too slow.', 'Speed of collection does not help if it gathers the wrong things.', 'More patrols would help.'],
      ['Direction is missing: the commander\'s needs have not been set.', 'Yes. The cycle begins with direction.', 'Staff should know anyway.'],
      ['Dissemination is poor.', 'Dissemination matters later; here the problem is at the start.', 'Reports are late.'],
    ], 1],
    ['Four notes: "Commander asks: can the enemy cross the river this week?"; "Patrol reports boats gathered upstream"; "Analysis: boats suffice for two regiments"; "Report sent to commander at noon".', [
      ['Which note is direction?', ['The commander\'s question', 'The patrol report', 'The analysis'], 'Direction sets the need.'],
      ['Which note is dissemination?', ['The report sent at noon', 'The analysis', 'The patrol report'], 'Dissemination delivers the result.'],
    ]],
    ['Resolved: the more information collected, the better the intelligence.', [
      ['What can too much unfiltered information cause?', [' overload that hides what matters', 'Better decisions always', 'Nothing'], 'Quantity is not understanding.'],
      ['What turns information into intelligence?', ['Analysis guided by direction', 'Collection alone', 'Secrecy'], 'Analysis.'],
    ]],
    [['What is the first stage of the intelligence cycle?', ['Direction', 'Dissemination', 'Collection'], 'The commander\'s need.'],
     ['What is dissemination?', ['Putting the result in the hands of those who need it, in time', 'Gathering reports', 'Grading sources'], 'Delivery.']]),
  S('Sources and their grading', [
    'Not every report deserves the same belief. A source is graded for reliability: has it been trustworthy before? And the information for credibility: does it fit what else is known?',
    'A reliable source may pass on a false report it believed; an unreliable source may tell the truth. So grade the two separately, and look for corroboration from independent sources.',
    'Two reports that come from the same original source are not corroboration, however many mouths repeat them.',
  ], 'Reading: reliability of source, credibility of information, independent corroboration.',
    ['Three newspapers report enemy troops massing, all citing the same traveller. An officer calls this confirmed by three sources. Is it?', [
      ['Yes; three reports agree.', 'Three reports from one origin are one report repeated.', 'They agree exactly.'],
      ['No; they share one source, so it is uncorroborated.', 'Yes. Corroboration requires independent sources.', 'But it is widely printed.'],
      ['Yes, if the newspapers are respectable.', 'Respectability of the repeater does not make the origin independent.', 'They have reputations.'],
    ], 1],
    ['Source A, usually reliable, reports enemy cavalry at the ford. Source B, untested, reports the same. A captured letter mentions horses at the ford.', [
      ['How should A be graded?', ['Reliable as a source, and the report consistent with others', 'Unreliable', 'Unknown'], 'Past record supports reliability.'],
      ['Does the captured letter corroborate?', ['Yes, if it is independent of A and B', 'No, never', 'Only if signed'], 'Independence matters.'],
    ]],
    ['Resolved: a reliable source can be believed without checking.', [
      ['Why not?', ['A reliable source may pass on a false report it believed', 'Reliable sources lie', 'Checking is tradition'], 'Separate source and information.'],
      ['What should be sought?', ['Independent corroboration', 'More copies', 'The source\'s opinion'], 'Corroboration.'],
    ]],
    [['What does reliability grade?', ['The source\'s past trustworthiness', 'The weather', 'The report\'s length'], 'The source.'],
     ['When do two reports corroborate each other?', ['When they come from independent sources', 'When they use the same words', 'When printed twice'], 'Independence.']]),
  S('Codes and ciphers', [
    'A cipher changes the letters of a message; a code replaces words or phrases with other words or signs. Both hide meaning from anyone who does not hold the key.',
    'Substitution replaces each letter with another; transposition keeps the letters but changes their order. Simple substitution falls to counting: in English the letter e is the most common, and the pattern of frequencies betrays the cipher.',
    'The key must be kept safe and changed often. A strong cipher with a stolen key is no cipher at all.',
  ], 'Reading: cipher vs code; substitution and transposition; frequency; key security.',
    ['A clerk proposes using the same substitution cipher all year because the men find changes confusing. What is the risk?', [
      ['Little; the cipher is strong.', 'The longer one key is used, the more material an enemy has to break it, and the more chances it is compromised.', 'Simplicity helps.'],
      ['The key may be broken or compromised over time; change it regularly and train the men.', 'Yes. Key security and rotation matter as much as the cipher.', 'Training takes time.'],
      ['Use a code instead, unchanged.', 'An unchanged code has the same weakness.', 'Codes are easier.'],
    ], 1],
    ['An intercepted message begins "QJAJ". In the language, e is the most common letter.', [
      ['If this is simple substitution, what might J stand for?', ['e', 'q', 'z'], 'J appears most often in the sample.'],
      ['What kind of cipher keeps the letters but changes their order?', ['Transposition', 'Substitution', 'A code'], 'Transposition reorders.'],
    ]],
    ['Resolved: the strength of a cipher lies entirely in its method.', [
      ['What else determines strength?', ['The secrecy and handling of the key', 'The paper', 'The messenger\'s speed'], 'Key security.'],
      ['Can a strong method fail?', ['Yes, if the key is stolen', 'No', 'Only if old'], 'A stolen key opens it.'],
    ]],
    [['What does a substitution cipher do?', ['Replaces each letter with another', 'Changes the order of letters', 'Replaces whole words'], 'Letter for letter.'],
     ['Which letter is most common in English?', ['e', 'z', 'q'], 'Frequency analysis uses this.']]),
  S('Deception and counter-intelligence', [
    'Deception makes the enemy act wrongly: to guard where you will not strike, to move where you want him. It works by feeding him what he expects to see.',
    'Counter-intelligence protects your own secrets: need to know, care with papers, and attention to the careless word in a tavern or a letter home.',
    'The two meet: a deception is ruined by a careless word, and a secret kept is the ground on which deception is built.',
  ], 'Reading: deception feeds expectations; need to know; careless talk.',
    ['To deceive the enemy about a crossing, an officer proposes false camps upstream, but also wants every regiment told the real plan so they are ready. What is the flaw?', [
      ['False camps are expensive.', 'Cost is minor compared with secrecy.', 'They take men.'],
      ['Telling every regiment spreads the real plan beyond need to know and risks a leak.', 'Yes. Only those who must know the real plan should know it.', 'Morale needs truth.'],
      ['The enemy may not see the camps.', 'That is possible, but the greater risk is the leak.', 'Scouts may miss them.'],
    ], 1],
    ['Plan: false camps upstream with many fires; real crossing downstream at night; orders to crossing units sealed until dusk.', [
      ['What does sealing orders until dusk protect?', ['The real plan from leaks', 'The fires', 'The boats'], 'Need to know until the last moment.'],
      ['Why many fires in the false camps?', ['To make the enemy believe the main force is upstream', 'For warmth', 'To signal our troops'], 'Deception feeds belief.'],
    ]],
    ['Resolved: deception is dishonourable and has no place in war.', [
      ['What distinguishes deception from treachery?', ['Deception misleads the enemy without breaking a pledged word or protected sign', 'Nothing', 'Deception is always treachery'], 'Ruses are distinguished from perfidy.'],
      ['Why is deception valued?', ['It makes the enemy act wrongly and saves lives', 'It is entertaining', 'It replaces fighting'], 'It reduces cost.'],
    ]],
    [['What is the aim of deception?', ['To make the enemy act wrongly', 'To inform the enemy', 'To hide from our own troops'], 'Mislead.'],
     ['What does need to know mean?', ['Only those who must know a secret are told it', 'Everyone is told', 'Nobody is told'], 'Limiting spread.']]),
  S('Order of battle and the intelligence estimate', [
    'The order of battle lists the enemy\'s units, their strength and their commanders. It is built piece by piece from reports, prisoners and papers, and it is never quite finished.',
    'The intelligence estimate asks what the enemy can do and what he is likely to do. Capabilities come first: what his forces make possible. Intentions follow, judged with care, for intentions can change.',
    'Honesty is the estimate\'s duty. An estimate written to please the commander is worse than none, for it leads him to act on a comfort.',
  ], 'Reading: units, strength, commanders; capabilities before intentions; honest estimates.',
    ['The commander hopes the enemy will withdraw. The evidence suggests he is reinforcing. A staff officer proposes wording the estimate so it does not contradict the commander\'s hope. What should happen?', [
      ['Soften the wording; the commander knows best.', 'An estimate shaped to please leads to decisions on a comfort.', 'It avoids conflict.'],
      ['State the evidence plainly, including that reinforcement is indicated.', 'Yes. Honesty is the estimate\'s duty.', 'The commander may be angry.'],
      ['Omit the estimate.', 'Silence leaves the hope unchallenged.', 'No harm done.'],
    ], 1],
    ['Order of battle extract: 2nd Division, about 6,000, General Marle; 5th Cavalry, about 800; reserve unknown.', [
      ['What does the order of battle record?', ['Units, strength and commanders', 'The weather', 'Our own plans'], 'Enemy forces.'],
      ['Why list capabilities before intentions?', ['Capabilities show what is possible; intentions may change', 'Intentions are unknown always', 'Capabilities are secret'], 'Capabilities first.'],
    ]],
    ['Resolved: intelligence should tell the commander what the enemy intends.', [
      ['Why are intentions hard to know?', ['They can change and be concealed', 'They are written down', 'They do not matter'], 'Intentions shift.'],
      ['What is more solid?', ['Capabilities, grounded in forces', 'Rumours', 'Hopes'], 'Capabilities.'],
    ]],
    [['What does an order of battle list?', ['Enemy units, strengths and commanders', 'Our supply stocks', 'The terrain'], 'Enemy forces.'],
     ['What is the duty of an intelligence estimate?', ['Honesty, even when unwelcome', 'Agreement with the commander', 'Brevity'], 'Plain evidence.']]),
  S('Prisoners, their rights and their papers', [
    'A prisoner is an enemy who can no longer fight, and the law protects him. He is questioned, but not coerced; his papers may be examined, but his person is not abused.',
    'Information from a prisoner is weighed like any other: he may know little, remember badly, or say what he thinks will please or mislead.',
    'The officer who keeps the law with prisoners keeps the honour of the Republic and the hope that its own soldiers will be treated likewise.',
  ], 'Reading: prisoners protected by law; questioning without coercion; weighing their information.',
    ['A prisoner refuses to answer. A sergeant suggests that withholding food will loosen his tongue. What is the lawful course?', [
      ['Allow it; information may save lives.', 'Coercion is forbidden, and information gained by it is unreliable besides.', 'Lives are at stake.'],
      ['Forbid it; question lawfully and rely on papers and other sources.', 'Yes. The law protects the prisoner, and lawful means remain.', 'We may learn less.'],
      ['Threaten it without doing it.', 'Threats are a form of coercion.', 'It is only a threat.'],
    ], 1],
    ['A prisoner says his regiment is 3,000 strong; his papers show a ration return for 1,800.', [
      ['How should the statement be treated?', ['With caution, weighed against the papers', 'As certain', 'As false'], 'Prisoners may be mistaken or misleading.'],
      ['Why does the law protect prisoners?', ['They can no longer fight and are in our power', 'They are allies', 'They pay ransom'], 'Protection of the helpless.'],
    ]],
    ['Resolved: in war, the treatment of prisoners is a matter of convenience.', [
      ['What makes it a matter of law and honour?', ['Prisoners are protected, and our own may be captured too', 'Nothing', 'Convenience'], 'Law and reciprocity.'],
      ['Does lawful treatment hinder intelligence?', ['No; lawful questioning and papers remain', 'Yes', 'Always'], 'Lawful means suffice.'],
    ]],
    [['May a prisoner be coerced to answer?', ['No', 'Yes', 'Only officers'], 'The law forbids coercion.'],
     ['How is a prisoner\'s information weighed?', ['Like any source, checked against others', 'As always true', 'As always false'], 'Weighed.']]),
]};

// ================================================================ Naval Academy
BANK['na:nav'] = { inst: 'the Naval Academy', field: 'navigation and seamanship', sessions: [
  S('Dead reckoning and the honest log', [
    'Dead reckoning finds the ship\'s position from her last known position, her course and her speed over the time run. No stars, no land: only arithmetic and an honest log.',
    'Distance is speed times time: six knots for four hours is twenty-four miles. Course steered and distance run are laid off on the chart from the last fix.',
    'But dead reckoning drifts. Leeway from the wind, current setting the ship off, a helmsman steering a little wide: each hour adds its small errors. So the reckoning is checked by a fix whenever one can be had, and the difference is the set and drift you have suffered.',
  ], 'Reading: position from course, speed and time; errors accumulate; check by a fix.',
    ['After a night of squalls your dead reckoning puts the ship twelve miles offshore, but a glimpse of a headland suggests she is nearer five. The captain asks for your position. What do you give?', [
      ['The dead reckoning; it was carefully kept.', 'Care does not remove leeway and current. The glimpse is evidence, even if imperfect.', 'The log is written.'],
      ['Report both, with the bearing of the headland, and treat the observed position as the better.', 'Yes. The fix checks the reckoning, and the difference tells you the set and drift.', 'The captain wants one answer.'],
      ['Split the difference.', 'Averaging without judging the evidence hides which is better.', 'Compromise.'],
    ], 1],
    ['Log: departed fix at noon; course held; speed 7 knots; at 4 p.m. a fix shows the ship 5 miles east of the reckoning.', [
      ['How far did the reckoning carry the ship?', ['28 miles', '11 miles', '7 miles'], 'Seven knots for four hours.'],
      ['What does the difference from the fix reveal?', ['A set to the east, from current or leeway', 'An error in the clock only', 'Nothing'], 'The difference is set and drift.'],
    ]],
    ['Resolved: dead reckoning is obsolete once sights can be taken.', [
      ['When is dead reckoning still needed?', ['Between fixes, and when sky or land cannot be seen', 'Never', 'Only in harbour'], 'It carries the position between fixes.'],
      ['What keeps it honest?', ['Checking by fixes', 'A longer log', 'More knots'], 'Fixes reveal drift.'],
    ]],
    [['A ship runs at six knots for four hours. How far has she gone?', ['Twenty-four miles', 'Ten miles', 'Twenty-four knots'], 'Speed times time.'],
     ['Why does a dead-reckoning position grow less certain?', ['Errors from leeway, current and steering accumulate', 'The log line stretches', 'Charts shrink'], 'Errors add each hour.']]),
  S('The sextant sight', [
    'The sextant measures the angle between a heavenly body and the horizon. That angle, the altitude, with the exact time, tells you a line on which the ship must lie.',
    'Bring the body down: look at the horizon and move the arm until the sun\'s reflection just touches it. Rock the sextant gently; the sun should kiss the horizon at the bottom of its swing.',
    'Check index error before each sight by setting zero and seeing whether the horizon images line up. Correct for the height of eye, refraction, and the sun\'s semi-diameter. At noon the sun\'s greatest altitude gives latitude directly.',
  ], 'Reading: altitude; bringing the body down; index error; corrections; the noon sight.',
    ['The horizon is hazy, and a midshipman proposes taking the sight anyway and correcting later by guesswork. What is the better practice?', [
      ['Take it and guess the correction.', 'A guessed correction makes a guessed position.', 'Something is better than nothing.'],
      ['Take it only if the horizon can be seen well enough to judge the contact, note the conditions, and seek another check.', 'Yes. A sight is only as good as the horizon it uses.', 'We may get none.'],
      ['Skip sights entirely that day.', 'Other checks, like dead reckoning and soundings, continue; but do not invent a sight.', 'Safer.'],
    ], 1],
    ['Sight notes: index error +2 minutes; observed altitude 41° 10\'; height of eye correction -4 minutes.', [
      ['What is index error?', ['The error of the instrument itself', 'The error of the clock', 'The current'], 'Checked before each sight.'],
      ['What does the noon sight give most directly?', ['Latitude', 'Longitude', 'Speed'], 'The sun\'s greatest altitude.'],
    ]],
    ['Resolved: a sextant sight gives the ship\'s position.', [
      ['What does one sight give?', ['A line of position', 'An exact point', 'The course'], 'One altitude gives a line.'],
      ['What fixes the position?', ['Crossing lines from more than one sight, or a sight with another line', 'One sight', 'The log'], 'Lines cross at the fix.'],
    ]],
    [['What does a sextant measure?', ['The angle between a body and the horizon', 'The time', 'The heading'], 'The altitude.'],
     ['How is index error found?', ['Set the sextant to zero and see if the horizon images line up', 'From the almanac', 'By comparing ships'], 'Instrument error.']]),
  S('Chart work and the fix', [
    'A chart is a map of the sea: depths, dangers, lights and the coast as seen from seaward. The latitude scale on its side is also the distance scale: one minute of latitude is one sea mile.',
    'A bearing is the direction of an object from the ship, clockwise from north. Two bearings of two objects cross at your position; three make a small triangle, the cocked hat. A large cocked hat means an error somewhere.',
    'The compass points to magnetic north, the chart to true north; the difference is variation, printed on the compass rose. Apply it before laying off any bearing, and draw clearing lines to keep off dangers.',
  ], 'Reading: latitude scale; bearings and fixes; cocked hat; variation; clearing lines.',
    ['Three bearings give a cocked hat nearly a mile across. The officer of the watch proposes to take its centre as the fix and carry on toward a rocky coast. What do you advise?', [
      ['Accept the centre.', 'A large cocked hat signals an error; the centre may be far from the truth near rocks.', 'It is the usual practice.'],
      ['Check the bearings and compass error, take them again, and keep well clear until sure.', 'Yes. Near danger, uncertainty calls for caution and rechecking.', 'It delays the passage.'],
      ['Ignore the bearings and trust dead reckoning.', 'Dead reckoning has its own drift; better to fix the bearings.', 'Simpler.'],
    ], 1],
    ['Chart: lighthouse bearing 050° magnetic; variation 10° west; a shoal lies inside the line bearing 070° true from the lighthouse.', [
      ['What is the true bearing of the lighthouse?', ['040°', '060°', '050°'], 'Westerly variation is subtracted.'],
      ['What is a clearing line?', ['A bearing that keeps the ship clear of a danger', 'A line of latitude', 'A sounding'], 'Do not cross it.'],
    ]],
    ['Resolved: a fix from two bearings is always sufficient.', [
      ['What can two bearings not reveal?', ['An error in one of them', 'The position', 'The objects'], 'Three bearings show error by the cocked hat.'],
      ['When are two acceptable?', ['When checked by a third line or sounding', 'Always', 'Never'], 'A check helps.'],
    ]],
    [['What is one minute of latitude equal to?', ['One sea mile', 'One land mile', 'One knot'], 'Distance scale.'],
     ['What does a large cocked hat tell you?', ['There is an error in one of the bearings', 'The ship is fast', 'The chart is old'], 'Good bearings make a small triangle.']]),
  S('Tides, currents and coastal pilotage', [
    'The tide rises and falls twice a day on most coasts, more at springs near new and full moon, less at neaps near the quarters. The tidal stream sets along the coast and turns with the tide.',
    'A ship crossing a stream is carried sideways; the pilot allows for the set, steering upstream of the course to be made good.',
    'Coastal pilotage reads lights, buoys and leading marks. Two marks in line keep the ship on a safe track; buoys mark channels and dangers, and their colours and shapes are read by the buoyage rules.',
  ], 'Reading: springs and neaps; set of the stream; leading marks and buoys.',
    ['You must enter harbour at neaps, but the charted depth over the bar is for low water springs. The tide tables show a small rise. Do you cross?', [
      ['Yes; neaps are always deeper than springs.', 'At low water neaps the water does not fall as far, but the time and height still matter; check the predicted height for the hour.', 'Neaps sound safe.'],
      ['Compute the depth at the planned hour from the tide tables and cross only with a safe margin under the keel.', 'Yes. Depth depends on the hour\'s tide, and a margin covers uncertainty.', 'Margins waste time.'],
      ['Cross at any time; the chart gives the depth.', 'The charted depth is a datum, not the depth at every hour.', 'Charts are reliable.'],
    ], 1],
    ['Passage: leading marks in line bearing 300°; tidal stream setting north at 2 knots; course to steer must allow for it.', [
      ['What do leading marks in line show?', ['The ship is on the safe track', 'The tide is high', 'The wind direction'], 'In line means on the lead.'],
      ['How does the stream affect the course?', ['The ship must steer to offset the set', 'It does not', 'It changes the depth only'], 'Allow for set.'],
    ]],
    ['Resolved: tides are predictable, so they pose no danger to a careful navigator.', [
      ['What can make tidal predictions wrong?', ['Wind and pressure changing sea level', 'Nothing', 'The moon'], 'Weather alters tides.'],
      ['Why still respect tides?', ['Depths and streams change with them', 'They are unpredictable', 'They are slow'], 'They affect depth and set.'],
    ]],
    [['When do spring tides occur?', ['Near new and full moon', 'Near the quarters', 'At midsummer only'], 'Springs.'],
     ['What do two leading marks in line show?', ['A safe track', 'A danger', 'The depth'], 'Leading line.']]),
  S('Handling ships: coming alongside and anchoring', [
    'Bringing a ship alongside is a matter of approach angle, speed and the use of wind and tide. Approach slowly, into the wind or stream where you can, so that they help to stop her.',
    'Lines are passed in order: the head line and springs first to control the ship along the quay, then breast lines to hold her in. A spring line leading aft from the bow, with the engine going ahead gently, brings the stern in.',
    'Anchoring needs holding ground, enough cable for the depth, and room to swing. Let go at the right spot, veer cable as she drops back, and check that she holds.',
  ], 'Reading: approach into wind or stream; order of lines and springs; holding ground and scope.',
    ['You approach a quay with a strong wind blowing onto it. The ship is making more speed than planned. What do you do?', [
      ['Carry on; the lines will stop her.', 'Lines cannot safely stop a heavy ship moving fast; they part or damage the quay.', 'They are strong.'],
      ['Go round and approach again more slowly, using the wind to judge the closing.', 'Yes. A second approach is cheaper than a collision.', 'It looks hesitant.'],
      ['Drop anchor at speed to stop.', 'Anchoring at speed risks damage and does not guarantee a stop.', 'It stops ships.'],
    ], 1],
    ['Anchorage: depth 10 fathoms, good holding clay; a tide will turn in three hours; other ships anchored nearby.', [
      ['What scope of cable is usual?', ['Several times the depth', 'Equal to the depth', 'Half the depth'], 'Scope lets the anchor hold.'],
      ['What must be allowed for?', ['Room to swing when the tide turns', 'Nothing', 'The colour of the buoy'], 'Swinging room.'],
    ]],
    ['Resolved: a ship should always anchor rather than come alongside in bad weather.', [
      ['When is alongside necessary?', ['For cargo, repairs or orders', 'Never', 'Always'], 'Purpose matters.'],
      ['What makes anchoring safe?', ['Holding ground, scope and swinging room', 'Speed', 'The flag'], 'Conditions.'],
    ]],
    [['Why approach a berth into the wind or stream?', ['So that they help to stop the ship', 'To go faster', 'For the sails only'], 'Control.'],
     ['What is a spring line used for?', ['To control the ship fore and aft along the quay', 'To raise the anchor', 'To hoist sails'], 'Springs.']]),
  S('Signals, flags and a passage planned', [
    'Ships speak across water by flag hoist and by lamp. A hoist is read from the top down and from the ship outward; each flag has a meaning alone or in combination.',
    'At night the lamp sends short and long flashes. Signals must be acknowledged, for a signal not acknowledged may not have been understood.',
    'Planning a passage from harbour to harbour gathers it all: courses and distances, tides and streams, lights and dangers, and the signals you may need to make.',
  ], 'Reading: flag hoists read top down; lamp signals; acknowledgement; passage planning.',
    ['You send a signal by lamp and receive no acknowledgement. The officer of the watch says the other ship must have seen it. What do you do?', [
      ['Assume it was understood.', 'No acknowledgement means it may not have been seen or understood.', 'Lamps are bright.'],
      ['Repeat the signal and seek acknowledgement, or use another means.', 'Yes. A signal is complete when acknowledged.', 'It takes time.'],
      ['Change course to pass close and shout.', 'Closing may be unsafe; repeat first.', 'Voice is clear.'],
    ], 1],
    ['Passage plan: harbour A to harbour B, 60 miles; tide fair for the first four hours; a light on the cape flashing every 10 seconds; shoals south of the track.', [
      ['How should the departure be timed?', ['To carry the fair tide', 'At random', 'At midnight always'], 'Use the tide.'],
      ['What keeps the ship off the shoals?', ['Keeping north of the planned track and checking bearings on the light', 'Speed', 'The flag'], 'Position checks.'],
    ]],
    ['Resolved: radio has made flags and lamps unnecessary.', [
      ['When are visual signals still needed?', ['When radio fails or silence is required, and for close manoeuvring', 'Never', 'Only in port'], 'Backup and silence.'],
      ['What do flags still give?', ['Simple, visible signals understood by all', 'Secrecy', 'Speed'], 'Common code.'],
    ]],
    [['How is a flag hoist read?', ['From the top down', 'From the bottom up', 'From left to right only'], 'Top down.'],
     ['When is a signal complete?', ['When acknowledged', 'When sent', 'When written'], 'Acknowledgement.']]),
]};

BANK['na:hist'] = { inst: 'the Naval Academy', field: 'naval history, strategy and maritime law', sessions: [
  S('Sea power and the trade of nations', [
    'A nation that lives by trade lives by the sea, and the sea is held by fleets. Sea power is the ability to use the sea for one\'s own commerce and to deny it to an enemy.',
    'Command of the sea is rarely absolute. It is local and temporary: a fleet controls the waters where it is, while it is there. The strategist asks where command matters and when.',
    'Trade, colonies, fisheries and the supply of armies overseas all depend on that command. A fleet that wins a battle but loses the trade routes has won little.',
  ], 'Reading: sea power as use and denial; command local and temporary; trade and supply.',
    ['A victorious admiral proposes to pursue the beaten enemy fleet into distant waters, leaving the home trade routes thinly guarded. Is pursuit wise?', [
      ['Yes; destroy the enemy utterly.', 'Destruction matters, but if the trade routes are left open to raiders, the victory\'s purpose is lost.', 'Finish the enemy.'],
      ['Pursue only so far as command of the vital routes is kept.', 'Yes. Command is valuable where trade and supply depend on it.', 'The enemy may recover.'],
      ['Never pursue.', 'Pursuit may be right if the routes are secure.', 'Caution.'],
    ], 1],
    ['A map of trade routes: grain from the south, timber from the north, a narrow strait between.', [
      ['Where does command matter most?', ['At the strait and along the routes', 'In distant oceans', 'In harbour'], 'Where trade passes.'],
      ['What does command of the sea allow?', ['Use of the sea for one\'s own trade and denial to the enemy', 'Control of land', 'Peace'], 'Use and denial.'],
    ]],
    ['Resolved: sea power decides the fate of nations.', [
      ['What limits the claim?', ['Land campaigns, alliances and finance also decide', 'Nothing', 'Sea power is irrelevant'], 'Other factors.'],
      ['What does it get right?', ['Trade and overseas supply depend on the sea', 'Nothing', 'Everything'], 'Dependence on sea.'],
    ]],
    [['What is sea power?', ['The ability to use the sea and deny it to an enemy', 'The number of ships only', 'Coastal forts'], 'Use and denial.'],
     ['Is command of the sea usually absolute?', ['No, it is local and temporary', 'Yes', 'Only in peace'], 'Where and when the fleet is.']]),
  S('The blockade', [
    'A blockade closes a coast to trade and keeps an enemy fleet in harbour. It is a slow weapon: it starves commerce and wears down the enemy, but it ties up ships for months.',
    'Close blockade watches the enemy ports directly; distant blockade waits where the enemy must pass. Weather, supply and the endurance of crews decide which can be kept.',
    'By the law of nations a blockade, to bind neutrals, must be declared and effective: a paper blockade that ships pass freely does not count.',
  ], 'Reading: close and distant blockade; endurance; declaration and effectiveness.',
    ['Your fleet blockades a port, but winter gales force it off the coast repeatedly, and neutral ships slip in. Can the blockade be enforced against neutrals?', [
      ['Yes; it was declared.', 'Declaration alone is not enough; a blockade must be effective.', 'Neutrals were warned.'],
      ['Only while it is effectively maintained; otherwise neutral prizes are doubtful in law.', 'Yes. Effectiveness is required.', 'Law is inconvenient.'],
      ['Seize all neutrals regardless.', 'That breaches neutral rights and invites conflict.', 'It stops trade.'],
    ], 1],
    ['Blockade log: fleet driven off by gales 12 days in a month; 9 neutral ships entered; supplies for the fleet arrive irregularly.', [
      ['Is the blockade effective?', ['Doubtfully; it is frequently interrupted', 'Yes', 'Only at night'], 'Frequent interruption weakens effectiveness.'],
      ['What might improve it?', ['Better supply and relief of ships so the watch is kept', 'More declarations', 'Fewer ships'], 'Endurance.'],
    ]],
    ['Resolved: blockade is the surest way to win a naval war.', [
      ['What limits blockade?', ['It is slow and ties up ships', 'It is illegal', 'It is fast'], 'Time and resources.'],
      ['When is it effective?', ['When maintained and the enemy depends on trade', 'Always', 'Never'], 'Conditions.'],
    ]],
    [['What must a blockade be to bind neutrals?', ['Declared and effective', 'Secret', 'Close only'], 'Law of nations.'],
     ['What is a distant blockade?', ['One that waits where the enemy must pass', 'One off the enemy port', 'One in home waters only'], 'Distant.']]),
  S('Fleet actions and the line of battle', [
    'The line of battle set ships in a column so that each could fire its broadside without masking its neighbour. Discipline in keeping the line was the mark of a fleet.',
    'Breaking the enemy\'s line let a fleet concentrate on part of it, bringing many guns against few. But breaking the line risked disorder.',
    'Signals, wind and the skill of captains decided whether a plan survived the first broadside.',
  ], 'Reading: line of battle; breaking the line and concentration; signals and wind.',
    ['An admiral wants to break the enemy line, but his captains are newly joined and signals have been poorly understood in exercises. What should weigh most?', [
      ['The boldness of the plan.', 'A plan that depends on coordination fails if coordination fails.', 'Boldness wins.'],
      ['Whether the fleet can carry out the manoeuvre together; train or choose a simpler plan.', 'Yes. Execution decides.', 'Simpler is timid.'],
      ['The wind alone.', 'Wind matters, but so does the fleet\'s ability.', 'Weather.'],
    ], 1],
    ['Battle account: enemy in line; our fleet breaks through in two places; enemy rear cut off and engaged by superior numbers.', [
      ['What did breaking the line achieve?', ['Concentration of force on part of the enemy', 'Escape', 'A blockade'], 'Many against few.'],
      ['What risk did it bring?', ['Disorder among our own ships', 'Loss of wind', 'Loss of flags'], 'Disorder.'],
    ]],
    ['Resolved: keeping the line is always the best tactic.', [
      ['What can rigid adherence to the line forgo?', ['Opportunities to concentrate force', 'Discipline', 'Signals'], 'Concentration.'],
      ['Why was the line valued?', ['It let every ship fire its broadside in order', 'It was fast', 'It hid ships'], 'Broadsides.'],
    ]],
    [['Why did fleets form the line of battle?', ['So each ship could fire its broadside without masking others', 'To sail faster', 'To hide numbers'], 'Broadsides.'],
     ['What did breaking the line allow?', ['Concentrating force on part of the enemy', 'Retreating safely', 'Anchoring'], 'Concentration.']]),
  S('Convoy, escort and amphibious landings', [
    'Convoy gathers merchantmen under escort, so that raiders must face warships to reach them. Scattered ships are taken one by one; gathered ships are defended together.',
    'Amphibious landings put an army ashore from the sea. Boats, beaches and covering ships must work to one timetable: the ships silence the shore, the boats land the troops in order, and supplies follow.',
    'Both depend on timing and protection. A convoy without escort is a prize; a landing without covering fire is a slaughter.',
  ], 'Reading: convoy concentrates defence; landings need covering fire, order and supply.',
    ['Merchants complain that convoy delays them until all are assembled. They prefer to sail alone. How should the navy answer?', [
      ['Let them sail alone; speed is commerce.', 'Alone, each is easy prey.', 'They know their trade.'],
      ['Show that the delay is repaid by protection, and keep convoys regular.', 'Yes. Concentration defends.', 'Delays cost money.'],
      ['Escort each ship separately.', 'There are not enough escorts.', 'Ideal.'],
    ], 1],
    ['Landing plan: covering ships bombard the beach at dawn; first wave lands at the half hour; supplies at noon.', [
      ['What must happen before the first wave lands?', ['The covering ships suppress the shore defences', 'Supplies land', 'The fleet departs'], 'Covering fire.'],
      ['Why must supplies follow promptly?', ['Troops ashore need ammunition and food to hold', 'For the ships', 'For ceremony'], 'Sustain the landing.'],
    ]],
    ['Resolved: convoy is purely defensive and cannot win a war.', [
      ['What does convoy protect?', ['The trade and supply on which war depends', 'Nothing', 'Only morale'], 'Strategic value.'],
      ['Can defence contribute to victory?', ['Yes, by denying the enemy his aim', 'No', 'Only offence wins'], 'Denial.'],
    ]],
    [['Why is convoy safer than sailing alone?', ['Escorts defend gathered ships together', 'It is faster', 'It is secret'], 'Concentration.'],
     ['What do covering ships do in a landing?', ['Suppress shore defences', 'Carry troops', 'Lay mines'], 'Covering fire.']]),
  S('The age of steam', [
    'Steam freed fleets from the wind. A steamship could hold station off a blockaded port in a calm, and move against the wind that held sailing ships.',
    'But steam brought dependence on coal, and coaling stations became strategic points. The fleet\'s reach was measured by its bunkers.',
    'Iron hulls, shell guns and screw propellers changed construction and tactics; the old line of wooden broadsides gave way to new formations.',
  ], 'Reading: independence from wind; coal and coaling stations; iron, shell and screw.',
    ['A steam fleet plans operations far from home, but coaling stations along the route belong to a neutral that may refuse coal. What should the planners consider first?', [
      ['The speed of the ships.', 'Speed matters less than fuel if coal cannot be had.', 'Fast ships.'],
      ['Fuel supply: endurance, colliers accompanying the fleet, and diplomatic arrangements.', 'Yes. Reach depends on coal.', 'Diplomacy is slow.'],
      ['The number of guns.', 'Guns are useless if the fleet cannot arrive.', 'Firepower.'],
    ], 1],
    ['Comparison: sailing frigate, dependent on wind; steam sloop, 8 days coal, needs coaling.', [
      ['What advantage does steam give?', ['Movement independent of the wind', 'No need for supply', 'Silence'], 'Independence from wind.'],
      ['What new dependence does it bring?', ['Coal and coaling stations', 'Sails', 'Oars'], 'Fuel.'],
    ]],
    ['Resolved: steam made seamanship less important.', [
      ['What did steam change?', ['Propulsion, not the need for navigation and ship handling', 'Everything', 'Nothing'], 'Seamanship remains.'],
      ['What new skills arose?', ['Engineering and fuel management', 'None', 'Rowing'], 'Engineering.'],
    ]],
    [['What did steam free fleets from?', ['Dependence on the wind', 'Dependence on fuel', 'The sea'], 'Wind.'],
     ['Why did coaling stations matter?', ['They determined the fleet\'s reach', 'They were forts', 'They built ships'], 'Reach.']]),
  S('Naval law and custom: prize, neutrality and the flag', [
    'At sea the law of nations governs capture. A prize is an enemy or contraband vessel taken in war; it is brought before a prize court, which judges whether the capture was lawful.',
    'Neutral ships have rights: their cargo is free except contraband bound for the enemy, and they may be visited and searched. A neutral flag does not protect contraband, nor an enemy cargo under some customs.',
    'The flag shows nationality, and its misuse is narrowly limited. Custom and treaty together make the law that officers must know before they board.',
  ], 'Reading: prize courts; neutral rights and contraband; visit and search; the flag.',
    ['A neutral merchantman is stopped. Her papers show grain bound for a neutral port, but a lieutenant suspects it will be sent on to the enemy. May she be condemned?', [
      ['Yes; suspicion is enough.', 'Suspicion of later movement does not make cargo contraband; the destination on the papers matters, and courts judge.', 'The enemy will get it.'],
      ['No, not on suspicion alone; examine papers and send her to a prize court only if lawful grounds exist.', 'Yes. Prize courts judge lawfulness.', 'She escapes.'],
      ['Seize the cargo and release the ship.', 'Seizure without grounds breaches neutral rights.', 'Compromise.'],
    ], 1],
    ['Case: a ship under a neutral flag carries muskets bound for an enemy port; papers list the cargo.', [
      ['What is the cargo?', ['Contraband', 'Free goods', 'Neutral property protected'], 'Arms bound for the enemy.'],
      ['Who decides whether the capture is lawful?', ['A prize court', 'The boarding officer', 'The neutral captain'], 'Courts judge.'],
    ]],
    ['Resolved: at sea in war, the stronger navy makes the law.', [
      ['What restrains the stronger navy?', ['The law of nations and neutral rights', 'Nothing', 'Its own flag'], 'Law.'],
      ['Why respect it?', ['To avoid war with neutrals and keep honour', 'It is convenient', 'No reason'], 'Consequences and honour.'],
    ]],
    [['What is a prize?', ['A vessel lawfully captured in war', 'A reward for sailors', 'A neutral port'], 'Capture.'],
     ['What may be done to a neutral ship?', ['Visit and search for contraband', 'Sink it', 'Nothing ever'], 'Visit and search.']]),
]};

BANK['na:ahw'] = { inst: 'the Naval Academy', field: 'seamanship and watchkeeping', sessions: [
  S('The rules of the road', [
    'Where ships meet, someone must give way. The rules of the road settle who: they exist so that each ship knows what the other will do.',
    'When two ships under sail meet end on, each turns to starboard. When their courses cross, the ship that has the other on her starboard side gives way, and the other holds her course and speed.',
    'Steam gives way to sail in the old rules, and every ship keeps a proper lookout. A ship that holds course must still act if collision becomes imminent.',
  ], 'Reading: end on, both turn to starboard; crossing, give way to the vessel on your starboard; stand-on vessel; lookout.',
    ['At night you see a sailing ship\'s red light on your starboard bow, closing. Your officer of the watch says she will surely give way. What do you do?', [
      ['Hold on; she must give way.', 'A red light on the starboard bow means you see her port side: she is crossing, and you may be the give-way vessel. And even the stand-on ship must act if collision nears.', 'Rules are rules.'],
      ['Determine who gives way from the aspect, take early action if it is you, and watch whether she acts.', 'Yes. Know the aspect, act in time, and never assume.', 'Early action may confuse.'],
      ['Turn to port to pass ahead.', 'Turning to port across her bow is dangerous.', 'It is quicker.'],
    ], 1],
    ['Situation: two steamships approaching end on, each seeing the other\'s masthead lights in line.', [
      ['What should each do?', ['Turn to starboard', 'Turn to port', 'Stop only'], 'Both alter to starboard.'],
      ['In a crossing, which ship gives way?', ['The one with the other on her starboard side', 'The faster', 'The larger'], 'Starboard rule.'],
    ]],
    ['Resolved: the stand-on vessel should never alter course.', [
      ['When must the stand-on vessel act?', ['When collision cannot be avoided by the give-way vessel alone', 'Never', 'Always'], 'Last-moment action.'],
      ['Why hold course otherwise?', ['So the give-way vessel can predict her', 'To save fuel', 'Tradition'], 'Predictability.'],
    ]],
    [['When two ships meet end on, what does each do?', ['Turns to starboard', 'Turns to port', 'Stops'], 'Starboard.'],
     ['What must every ship keep?', ['A proper lookout', 'A flag hoisted', 'Full speed'], 'Lookout.']]),
  S('Lights, shapes and sound signals', [
    'By night a ship is known by her lights: masthead lights, sidelights red to port and green to starboard, a stern light. Their arrangement tells whether she is under way, at anchor, fishing or not under command.',
    'By day shapes serve the same purpose: a ball for a ship at anchor, others for vessels restricted in their work.',
    'In fog the whistle, bell and gong speak: prolonged blasts for a vessel under way, the bell for one at anchor. Sound gives warning when sight cannot.',
  ], 'Reading: lights and their meaning; day shapes; fog signals.',
    ['In fog you hear a bell forward of the beam. A midshipman says it is a ship under way crossing you. Is he right?', [
      ['Yes; all fog signals are ships under way.', 'A bell signals a vessel at anchor; prolonged blasts signal one under way.', 'It is ahead.'],
      ['No; a bell indicates a vessel at anchor, so proceed with caution and sound.', 'Yes. Read the signal correctly and slow down.', 'Bells are confusing.'],
      ['Ignore it; fog signals are unreliable.', 'They are the only warning you have.', 'Unreliable.'],
    ], 1],
    ['Night sighting: a green sidelight and a masthead light, no red.', [
      ['Which side of the other ship do you see?', ['Her starboard side', 'Her port side', 'Her stern'], 'Green is starboard.'],
      ['What day shape marks a vessel at anchor?', ['A ball', 'A cone', 'A flag'], 'Anchor ball.'],
    ]],
    ['Resolved: lights are enough; sound signals are a relic.', [
      ['When are lights not enough?', ['In fog', 'At night', 'In harbour'], 'Fog hides lights.'],
      ['What do sound signals provide?', ['Warning and identity when sight fails', 'Decoration', 'Speed'], 'Fog warning.'],
    ]],
    [['What colour is the port sidelight?', ['Red', 'Green', 'White'], 'Red to port.'],
     ['What does a bell in fog indicate?', ['A vessel at anchor', 'A vessel under way', 'A pilot boat'], 'Anchor.']]),
  S('Ground tackle and heavy weather', [
    'Ground tackle is the anchors, cables and gear that hold a ship. Holding depends on the anchor, the ground, and the scope of cable: more cable lets the pull lie along the bottom.',
    'In heavy weather a ship may heave to, lying with the sea on the bow under small sail, or run before it; a sea anchor holds her head to the sea when she can do neither.',
    'The officer judges the sea, the room to leeward and the state of the ship before choosing.',
  ], 'Reading: anchor, ground, scope; heaving to, running, sea anchor.',
    ['Anchored in a rising gale, with a lee shore two miles astern, the cable is short because the crew found veering hard. What is the danger and the remedy?', [
      ['No danger; the anchor is down.', 'Short scope makes the pull lift the anchor, which may drag toward the lee shore.', 'It held so far.'],
      ['Veer more cable to increase scope, and prepare the second anchor and engines.', 'Yes. Scope helps holding, and preparations meet dragging.', 'Veering is hard.'],
      ['Weigh anchor and run before the gale at once.', 'That may be needed later, but first improve holding.', 'Leave.'],
    ], 1],
    ['Weather report: gale increasing; open sea to leeward; ship sound; crew tired.', [
      ['What does open sea to leeward allow?', ['Running before the gale or sea room to heave to', 'Anchoring safely', 'Nothing'], 'Sea room.'],
      ['What does a sea anchor do?', ['Holds the bow toward the sea', 'Holds the ship to the bottom', 'Speeds the ship'], 'Head to sea.'],
    ]],
    ['Resolved: in heavy weather, running before the gale is always best.', [
      ['When is running dangerous?', ['Near a lee shore or if the stern is pooped', 'Never', 'Always'], 'Shore and following seas.'],
      ['What alternatives exist?', ['Heaving to or a sea anchor', 'None', 'Anchoring in deep ocean'], 'Alternatives.'],
    ]],
    [['What does more scope of cable do?', ['Helps the anchor hold', 'Weakens holding', 'Nothing'], 'Pull along the bottom.'],
     ['What is heaving to?', ['Lying with the sea on the bow under small sail', 'Anchoring', 'Running fast'], 'Heave to.']]),
  S('Boatwork and man overboard', [
    'The ship\'s boats, cutter and whaler, are lowered by their falls. Lowering in a seaway needs care: the boat must be hooked and unhooked at the right moment, and kept from swinging.',
    'Man overboard demands instant action: a lookout points and never loses sight, a lifebuoy is thrown, the alarm is given, and the ship turns to recover.',
    'The turn brings the ship back along her track; the boat may be lowered if the sea allows. Every second counts in cold water.',
  ], 'Reading: lowering boats by the falls; lookout, lifebuoy, alarm, turn and recovery.',
    ['A man falls overboard. A midshipman rushes to lower a boat before telling anyone, losing sight of the man. What should have come first?', [
      ['Lowering the boat.', 'Without a lookout keeping sight, the man may be lost before the boat reaches the water.', 'Boats rescue.'],
      ['Pointing at the man and keeping him in sight, throwing a lifebuoy and raising the alarm.', 'Yes. Sight, buoy, alarm, then the turn.', 'Order is pedantic.'],
      ['Stopping the engines only.', 'Stopping helps but does not keep sight.', 'Stop.'],
    ], 1],
    ['Drill card: "Lookout points; lifebuoy; alarm; turn; boat if sea allows."', [
      ['Why must the lookout never lose sight?', ['The man is small in the sea and easily lost', 'To report later', 'For discipline'], 'Sight.'],
      ['What are the falls?', ['The tackles by which boats are lowered', 'The oars', 'The sails'], 'Falls.'],
    ]],
    ['Resolved: a boat should always be lowered for man overboard.', [
      ['When might it not be?', ['When the sea makes lowering more dangerous', 'Never', 'Always lower'], 'Sea state.'],
      ['What can the ship do instead?', ['Turn and recover alongside', 'Sail on', 'Wait'], 'Ship recovery.'],
    ]],
    [['What is thrown first to a man overboard?', ['A lifebuoy', 'A rope ladder', 'An anchor'], 'Buoy.'],
     ['How are boats lowered?', ['By their falls', 'By hand over the side', 'By crane always'], 'Falls.']]),
  S('The officer of the watch', [
    'The officer of the watch is the captain\'s representative on deck. He keeps the ship safe: course, lookout, lights, and the log.',
    'The standing orders tell him when to call the captain: land sighted unexpectedly, weather worsening, a strange sail, any doubt. He calls early rather than late.',
    'The log records the watch: courses, weather, sights and events. It is the ship\'s memory and, in dispute, its evidence.',
  ], 'Reading: responsibility on deck; when to call the captain; the log.',
    ['Near the end of your watch the barometer falls and the sky darkens, but the captain is asleep and you do not wish to disturb him. What do you do?', [
      ['Wait for the next watch to decide.', 'Weather can worsen quickly, and waiting passes the danger on.', 'It may pass.'],
      ['Call the captain as the standing orders require, and prepare the ship.', 'Yes. Call early rather than late.', 'He may be annoyed.'],
      ['Shorten sail yourself and say nothing.', 'Acting may be necessary, but the captain should know.', 'Initiative.'],
    ], 1],
    ['Standing orders extract: "Call me if land is sighted, if the weather worsens, if in any doubt."', [
      ['What is the common thread?', ['Anything that changes the ship\'s safety', 'Routine events', 'Meals'], 'Safety.'],
      ['What is the log\'s value?', ['The ship\'s record and evidence', 'A diary', 'Nothing'], 'Record.'],
    ]],
    ['Resolved: a good officer of the watch handles everything himself.', [
      ['What does that overlook?', ['The captain\'s responsibility and experience', 'Nothing', 'The log'], 'Captain.'],
      ['When is self-reliance right?', ['For routine matters within orders', 'Always', 'Never'], 'Routine.'],
    ]],
    [['Whom does the officer of the watch represent?', ['The captain', 'The crew', 'The harbour master'], 'Captain.'],
     ['When should the captain be called?', ['Early, when standing orders require or in doubt', 'Only after danger passes', 'Never at night'], 'Early.']]),
  S('A night passage: lights met and passed', [
    'A night passage tests everything: lights read correctly, rules applied, position checked by the lights on shore.',
    'A light\'s character, its flashes and period, identifies it. A flashing light every ten seconds is not the same as an occulting one, and mistaking them puts the ship on the wrong coast.',
    'Passing other ships at night means reading their sidelights and taking action early and clearly.',
  ], 'Reading: light characters; identifying coastal lights; meeting ships at night.',
    ['You expect a light flashing every ten seconds, but see one occulting every ten seconds. The navigator says they are much the same. Are they?', [
      ['Yes; the period is the same.', 'Flashing and occulting differ: one is mostly dark, the other mostly light. They mark different lights.', 'Same period.'],
      ['No; the character differs, so check the identity before trusting the position.', 'Yes. Identify by character.', 'Delay.'],
      ['Assume it is the expected light.', 'Assumption risks the wrong coast.', 'Probably.'],
    ], 1],
    ['Night log: 9 p.m. cape light flashing 10 s bearing 020°; 9.30 p.m. red sidelight on port bow, steady bearing.', [
      ['What does a steady bearing on the red sidelight suggest?', ['Risk of collision', 'Safe passing', 'A ship at anchor'], 'Constant bearing, closing.'],
      ['What identifies a coastal light?', ['Its character and period', 'Its colour only', 'Its height only'], 'Character.'],
    ]],
    ['Resolved: night passages are too dangerous and should be avoided.', [
      ['What makes them manageable?', ['Preparation, lookouts and identified lights', 'Luck', 'Speed'], 'Preparation.'],
      ['When are they necessary?', ['For schedules, tides and operations', 'Never', 'Always'], 'Necessity.'],
    ]],
    [['What identifies a light at night?', ['Its character and period', 'Its brightness', 'Its position only'], 'Character.'],
     ['What does a steady bearing on an approaching ship suggest?', ['Risk of collision', 'Safe passage', 'Anchoring'], 'Collision risk.']]),
]};

BANK['na:ahe'] = { inst: 'the Naval Academy', field: 'marine engineering', sessions: [
  S('Boilers and the steam cycle', [
    'The boiler turns water into steam by fire. The steam drives the engine, gives up its heat, and condenses back to water to be fed to the boiler again.',
    'Pressure is the measure of the steam\'s power, and the safety valve releases it before it grows dangerous. Water level must be kept: too low, and the boiler plates overheat.',
    'The stoker and the engineer watch gauges as carefully as the officer of the watch watches the sea.',
  ], 'Reading: steam cycle; pressure and safety valve; water level.',
    ['The gauge glass shows the water level falling, but the feed pump seems to be running. A stoker proposes to keep firing and watch. What do you do?', [
      ['Keep firing and watch.', 'If the level falls below the plates, they overheat and the boiler may fail.', 'Pumps recover.'],
      ['Ease the fires, check the feed and the gauge, and restore the level before firing hard.', 'Yes. Protect the plates first.', 'Speed drops.'],
      ['Open the safety valve.', 'That releases pressure but does not restore water.', 'Pressure.'],
    ], 1],
    ['Engine-room log: pressure 30 lb; water level low; feed pump noisy.', [
      ['What is the immediate concern?', ['Low water overheating the plates', 'Pressure too low', 'Noise'], 'Water level.'],
      ['What does the safety valve do?', ['Releases steam before pressure grows dangerous', 'Feeds water', 'Condenses steam'], 'Safety.'],
    ]],
    ['Resolved: higher boiler pressure is always better.', [
      ['What limits pressure?', ['The strength of the boiler', 'The crew', 'The sea'], 'Strength.'],
      ['What matters besides pressure?', ['Safe water level and sound machinery', 'Nothing', 'Colour'], 'Safety.'],
    ]],
    [['What does a boiler do?', ['Turns water into steam by fire', 'Condenses steam', 'Drives the propeller directly'], 'Steam.'],
     ['What happens if the water level is too low?', ['The plates overheat', 'Pressure falls only', 'Nothing'], 'Overheating.']]),
  S('Hull stability', [
    'A ship floats when the water she displaces weighs as much as she does. Stability is her tendency to return upright when heeled.',
    'The metacentre lies above the centre of gravity in a stable ship. Weight added high raises the centre of gravity and reduces stability; weight low increases it.',
    'Free surface, water loose in a compartment, moves as the ship rolls and reduces stability. The engineer watches loading and flooding alike.',
  ], 'Reading: buoyancy; metacentre and centre of gravity; top weight; free surface.',
    ['A ship takes water into a wide compartment, where it sloshes freely. An officer proposes to add ballast high up to balance a list. What is wrong?', [
      ['Nothing; balance is stability.', 'Weight high reduces stability, and free surface already reduces it.', 'Balance.'],
      ['Adding weight high worsens stability; pump out or confine the water and add weight low if needed.', 'Yes. Keep weight low and free surface small.', 'Pumping takes time.'],
      ['Ignore the list.', 'A list from free surface signals danger.', 'Minor.'],
    ], 1],
    ['Loading plan: coal low in bunkers; guns and stores on upper deck.', [
      ['Which lowers stability?', ['Heavy stores high on the upper deck', 'Coal low', 'Ballast low'], 'Top weight.'],
      ['What is free surface?', ['Loose liquid moving as the ship rolls', 'The deck', 'The sea outside'], 'Free surface.'],
    ]],
    ['Resolved: a stable ship is one that does not roll.', [
      ['What is stability really?', ['The tendency to return upright', 'Absence of rolling', 'Speed'], 'Return upright.'],
      ['Can a stable ship roll?', ['Yes, gently and recover', 'No', 'Only in harbour'], 'Rolling.'],
    ]],
    [['When does a ship float?', ['When displaced water weighs as much as the ship', 'When light', 'When anchored'], 'Displacement.'],
     ['What does weight added high do?', ['Reduces stability', 'Increases stability', 'Nothing'], 'Top weight.']]),
  S('Engines, coal and the stokehold', [
    'The reciprocating engine drives pistons in cylinders; valves admit steam at the right moment, and the crank turns the push into rotation.',
    'Coal is fired and trimmed in the stokehold. Trimmed bunkers keep the ship balanced; careless trimming leaves coal far from the furnaces when needed.',
    'The stokehold is hot, dusty and dangerous, and its discipline keeps steam up.',
  ], 'Reading: cylinders, valves, crank; firing and trimming; stokehold discipline.',
    ['The ship must steam at full speed for a day, but coal has been used from one side only, giving a list. What should be done?', [
      ['Continue; speed matters.', 'A list affects stability and handling.', 'Speed.'],
      ['Trim coal from the other side to correct the list, and plan use evenly.', 'Yes. Trimming keeps balance.', 'Labour.'],
      ['Flood a compartment.', 'Flooding adds free surface risk.', 'Quick.'],
    ], 1],
    ['Diagram: piston, slide valve, connecting rod, crank.', [
      ['What turns the piston\'s push into rotation?', ['The crank', 'The valve', 'The boiler'], 'Crank.'],
      ['What does the valve do?', ['Admits and releases steam at the right moments', 'Steers', 'Cools'], 'Timing.'],
    ]],
    ['Resolved: the stokehold is mere labour and needs no skill.', [
      ['What skill does it need?', ['Firing, trimming and keeping steam', 'None', 'Navigation'], 'Skill.'],
      ['Why does it matter to the ship?', ['Steam drives everything', 'It does not', 'Only comfort'], 'Steam.'],
    ]],
    [['What does the crank do?', ['Turns reciprocating motion into rotation', 'Admits steam', 'Holds coal'], 'Rotation.'],
     ['Why is coal trimmed?', ['To keep the ship balanced and coal at hand', 'To clean it', 'To dry it'], 'Balance.']]),
  S('Pumps, bilge and damage control', [
    'The bilge collects water that enters the ship; pumps keep it down. A rising bilge warns of a leak.',
    'Damage control shores bulkheads, patches holes and counter-floods to correct a list. Every measure must consider stability.',
    'Parties are trained and stationed so that damage is met at once.',
  ], 'Reading: bilge and pumps; shoring, patching, counter-flooding; parties.',
    ['After a collision the ship lists to port, and water rises in a port compartment. An officer proposes counter-flooding a starboard compartment at once. What must be checked?', [
      ['Nothing; counter-flood at once.', 'Counter-flooding adds weight and free surface; done wrongly it worsens stability.', 'Speed.'],
      ['The stability and the extent of flooding; shore and patch first where possible.', 'Yes. Measures must consider stability.', 'Delay.'],
      ['Abandon ship.', 'Too soon.', 'Safety.'],
    ], 1],
    ['Damage report: hole near waterline port; bilge rising slowly; pumps holding.', [
      ['What is the first action?', ['Patch the hole and shore nearby bulkheads', 'Counter-flood', 'Increase speed'], 'Stop entry.'],
      ['What does a rising bilge warn of?', ['A leak', 'Low coal', 'High speed'], 'Leak.'],
    ]],
    ['Resolved: pumps alone are sufficient damage control.', [
      ['What can pumps not do?', ['Close a large hole', 'Move water', 'Warn'], 'Holes.'],
      ['What else is needed?', ['Patching, shoring and stability measures', 'Nothing', 'More coal'], 'Repair.'],
    ]],
    [['What collects in the bilge?', ['Water entering the ship', 'Coal', 'Steam'], 'Water.'],
     ['What is shoring?', ['Propping bulkheads and decks', 'Painting', 'Pumping'], 'Props.']]),
  S('The propeller and watchkeeping', [
    'The propeller drives the ship by its pitch, the distance it would advance in one turn. Slip is the difference between that and the distance actually made.',
    'The engine-room watch reads gauges, keeps the log and answers the telegraph from the bridge.',
    'A breakdown is diagnosed by symptoms: loss of revolutions, noise, heat, pressure. The engineer traces cause before cure.',
  ], 'Reading: pitch and slip; gauges, log, telegraph; diagnosis.',
    ['Revolutions rise but speed does not. A junior engineer proposes opening the throttle further. What should be considered?', [
      ['Open the throttle.', 'If the propeller is damaged or slipping, more power may worsen it.', 'Speed.'],
      ['Investigate slip, propeller damage or fouling before adding power.', 'Yes. Diagnose first.', 'Delay.'],
      ['Stop engines.', 'Stopping may be needed, but first diagnose.', 'Stop.'],
    ], 1],
    ['Log: telegraph "half ahead"; revolutions normal; speed below expected.', [
      ['What does the difference suggest?', ['Increased slip or fouling', 'Telegraph failure', 'Nothing'], 'Slip.'],
      ['What does the telegraph carry?', ['Orders from the bridge to the engine room', 'Steam', 'Coal'], 'Orders.'],
    ]],
    ['Resolved: slip is always a fault.', [
      ['Is some slip normal?', ['Yes; a propeller always slips somewhat', 'No', 'Only in reverse'], 'Normal slip.'],
      ['When is slip a concern?', ['When it increases abnormally', 'Always', 'Never'], 'Change.'],
    ]],
    [['What is propeller pitch?', ['The distance it would advance in one turn', 'Its diameter', 'Its speed'], 'Pitch.'],
     ['What is slip?', ['The difference between theoretical and actual advance', 'A broken shaft', 'A wet deck'], 'Slip.']]),
  S('A breakdown at sea', [
    'A breakdown at sea tests diagnosis and leadership. The ship may be drifting toward danger while the engine room works.',
    'The engineer gathers symptoms, isolates the fault, and repairs with what is aboard. The bridge keeps the ship safe meanwhile.',
    'Afterwards the cause is recorded so that it does not recur.',
  ], 'Reading: diagnose, make safe, repair, record.',
    ['The engine stops; the ship drifts toward a lee shore; sail can be set but slowly. The engineer wants all hands below to repair. What comes first?', [
      ['All hands to repair.', 'The ship may go ashore before repair.', 'Repair.'],
      ['Make the ship safe, by sail or anchor, while the engineers diagnose.', 'Yes. Safety first, repair alongside.', 'Divided hands.'],
      ['Signal for help only.', 'Help may be far.', 'Help.'],
    ], 1],
    ['Breakdown notes: sudden loss of pressure; hissing near a joint; water level normal.', [
      ['What is the likely fault?', ['A steam leak at the joint', 'Low water', 'Propeller slip'], 'Leak.'],
      ['What follows repair?', ['Recording the cause', 'Nothing', 'Painting'], 'Record.'],
    ]],
    ['Resolved: breakdowns are the engineers\' business alone.', [
      ['Who else is involved?', ['The bridge, keeping the ship safe', 'Nobody', 'The cook'], 'Bridge.'],
      ['Why coordinate?', ['Safety and repair proceed together', 'Tradition', 'No reason'], 'Coordination.'],
    ]],
    [['What comes first in a breakdown near danger?', ['Making the ship safe', 'Painting', 'Logging'], 'Safety.'],
     ['Why record the cause?', ['So it does not recur', 'For punishment', 'No reason'], 'Prevention.']]),
]};

// ================================================================ Esopus University (Capitol University)
BANK['uni:law'] = { inst: 'Esopus University', field: 'law', sessions: [
  S('Sources of law', [
    'Law comes from more than one place. The Constitution stands highest; statutes made by the Congress follow; custom and precedent fill and interpret what the texts leave open.',
    'When sources conflict, the higher prevails. A statute contrary to the Constitution cannot stand; a custom contrary to a statute yields to it.',
    'The lawyer\'s first task is to find which sources govern the case, and in what order.',
  ], 'Reading: Constitution, statute, custom, precedent; hierarchy of sources.',
    ['A town custom allows drovers to cross any field. A statute later requires drovers to use public roads. A drover relies on the custom. Which governs?', [
      ['The custom; it is older.', 'Age does not outrank a statute. Custom yields to statute.', 'Tradition.'],
      ['The statute; custom yields to it.', 'Yes. The hierarchy places statute above custom.', 'Customs are local.'],
      ['Whichever the drover prefers.', 'Choice does not decide law.', 'Freedom.'],
    ], 1],
    ['Sources cited in a case: a statute of the Congress; a constitutional article; a line of earlier decisions.', [
      ['Which source stands highest?', ['The constitutional article', 'The statute', 'The decisions'], 'Constitution.'],
      ['What does precedent do?', ['Guides interpretation through earlier decisions', 'Repeals statutes', 'Makes custom'], 'Precedent.'],
    ]],
    ['Resolved: law is whatever the judges decide.', [
      ['What binds judges?', ['The Constitution and statutes', 'Nothing', 'Custom only'], 'Higher sources.'],
      ['What role do judges have?', ['Interpreting and applying the sources', 'Making all law', 'None'], 'Interpretation.'],
    ]],
    [['Which source of law stands highest?', ['The Constitution', 'Custom', 'Precedent'], 'Constitution.'],
     ['What happens when custom conflicts with statute?', ['The statute prevails', 'Custom prevails', 'Both apply'], 'Hierarchy.']]),
  S('Precedent and distinguishing', [
    'Stare decisis means standing by what has been decided. Like cases are decided alike, so that people can know the law and rely on it.',
    'But no two cases are identical. A court may distinguish an earlier case by showing a material difference in the facts.',
    'The skill is to find the ratio, the reason necessary to the decision, and to see whether it applies.',
  ], 'Reading: stare decisis; ratio; distinguishing.',
    ['An earlier case held a carrier liable for goods lost through careless packing. Your client\'s goods were lost when a flood swept the road. Counsel says the precedent binds. Does it?', [
      ['Yes; goods were lost in both.', 'The reason in the earlier case was carelessness. A flood may be a material difference.', 'Loss is loss.'],
      ['Perhaps not; the flood may distinguish it, unless carelessness also contributed.', 'Yes. Distinguishing turns on material differences.', 'Precedent is precedent.'],
      ['No precedent ever binds.', 'Precedent generally binds.', 'Freedom.'],
    ], 1],
    ['Case note: "Held: the seller must disclose known hidden defects. Reason: the buyer could not discover them."', [
      ['What is the ratio?', ['The seller must disclose known hidden defects the buyer could not discover', 'The seller always wins', 'The buyer pays'], 'Reason necessary.'],
      ['When can a case be distinguished?', ['When a material fact differs', 'When a party dislikes it', 'Never'], 'Material difference.'],
    ]],
    ['Resolved: precedent prevents justice by freezing the law.', [
      ['What does precedent provide?', ['Certainty and equal treatment', 'Nothing', 'Injustice only'], 'Certainty.'],
      ['How can law still develop?', ['By distinguishing, and by legislation', 'It cannot', 'By ignoring precedent'], 'Development.'],
    ]],
    [['What does stare decisis mean?', ['Standing by decided cases', 'Appealing', 'Repealing'], 'Precedent.'],
     ['What is the ratio of a case?', ['The reason necessary to its decision', 'The facts alone', 'The judge\'s name'], 'Ratio.']]),
  S('Statute and interpretation', [
    'Statutes are read first by their words, in their ordinary meaning. Where the words are clear, they govern.',
    'Where words are ambiguous, courts look to context, purpose and the statute as a whole.',
    'Interpretation is not rewriting. The court gives effect to what the Congress enacted.',
  ], 'Reading: ordinary meaning; ambiguity; context and purpose.',
    ['A statute forbids "vehicles in the park". A town wishes to place a decommissioned ambulance on a plinth as a memorial. Does the statute forbid it?', [
      ['Yes; an ambulance is a vehicle.', 'Purpose matters where application is doubtful; a memorial is not the mischief the statute addressed.', 'Words are words.'],
      ['Probably not; read in context and purpose, the statute addresses traffic, not memorials.', 'Yes. Context and purpose guide.', 'Loophole.'],
      ['Yes, unless the Congress amends it first.', 'Courts interpret without waiting.', 'Amendment.'],
    ], 1],
    ['Statute: "No person shall fish in the reservoir between March and June."', [
      ['May a person fish in July?', ['Yes, on the ordinary meaning', 'No', 'Only with a licence'], 'The prohibition is limited.'],
      ['When do courts look to purpose?', ['When the words are ambiguous', 'Always instead of words', 'Never'], 'Ambiguity.'],
    ]],
    ['Resolved: judges should interpret statutes according to their purpose, even against clear words.', [
      ['What is the danger?', ['Rewriting what the Congress enacted', 'Clarity', 'Speed'], 'Separation of powers.'],
      ['When does purpose help?', ['To resolve ambiguity', 'To override clear words', 'Never'], 'Ambiguity.'],
    ]],
    [['How are statutory words read first?', ['In their ordinary meaning', 'By purpose always', 'By custom'], 'Ordinary meaning.'],
     ['Who makes statutes?', ['The Congress', 'The courts', 'The towns'], 'Legislature.']]),
  S('Contracts', [
    'A contract is an agreement the law will enforce. It needs offer, acceptance and consideration: something of value exchanged.',
    'An offer must be definite; acceptance must match it. A reply that changes the terms is a counter-offer.',
    'Consideration distinguishes a bargain from a gift. A promise to make a gift is generally not enforceable as a contract.',
  ], 'Reading: offer, acceptance, consideration; counter-offer.',
    ['A merchant writes offering flour at 4 guilders a sack. The buyer replies, "I accept, but at 3 guilders." Later the buyer says he accepts at 4. Is there a contract at 4?', [
      ['Yes; he accepted eventually.', 'The reply at 3 was a counter-offer that ended the original offer.', 'He agreed later.'],
      ['No; the counter-offer ended the offer, unless the merchant makes a new one.', 'Yes. Acceptance must match.', 'Harsh.'],
      ['Yes, at 3.', 'The merchant never agreed to 3.', 'Compromise.'],
    ], 1],
    ['Letters: "I offer my horse for 50 guilders." Reply: "I accept." Later: "I promise to give you my saddle."', [
      ['Is there a contract for the horse?', ['Yes: offer, acceptance and consideration', 'No', 'Only if written'], 'Elements present.'],
      ['Is the promise of the saddle enforceable?', ['Generally no; it is a gift without consideration', 'Yes', 'Only if witnessed'], 'Gift.'],
    ]],
    ['Resolved: any promise should be enforceable.', [
      ['Why does law require consideration?', ['To distinguish bargains from mere promises and gifts', 'To raise fees', 'No reason'], 'Bargain.'],
      ['Are promises otherwise binding?', ['Morally perhaps, but not as contracts', 'Yes legally', 'Never morally'], 'Moral vs legal.'],
    ]],
    [['What three elements make a contract?', ['Offer, acceptance and consideration', 'Writing, seal and witness', 'Offer, payment and delivery'], 'Elements.'],
     ['What is a reply that changes the terms?', ['A counter-offer', 'An acceptance', 'A gift'], 'Counter-offer.']]),
  S('Torts and criminal law', [
    'A tort is a civil wrong: a duty owed, a breach of it, and damage caused. Negligence asks whether a reasonable person would have taken more care.',
    'Criminal law punishes acts done with a guilty intent, proved by the state beyond reasonable doubt.',
    'The same event may be both: a careless driver may face a civil claim and, if reckless, a prosecution.',
  ], 'Reading: duty, breach, damage; act and intent; burden of proof.',
    ['A shopkeeper leaves a cellar hatch open in a dim passage; a customer falls and is hurt. The shopkeeper says nobody had fallen before. Is he liable?', [
      ['No; no previous accident.', 'The question is whether reasonable care required securing the hatch, not whether luck had held.', 'No history.'],
      ['Likely yes, if reasonable care required guarding the hatch and the breach caused the harm.', 'Yes. Duty, breach, damage.', 'Harsh.'],
      ['Only if he intended harm.', 'Negligence does not require intent.', 'Intent.'],
    ], 1],
    ['Facts: a man takes a coat from a rack, believing it his own.', [
      ['Is he guilty of theft?', ['Likely no; theft requires intent to take another\'s property', 'Yes', 'Only if expensive'], 'Intent.'],
      ['What must the state prove in a criminal case?', ['Guilt beyond reasonable doubt', 'Probability', 'Nothing'], 'Burden.'],
    ]],
    ['Resolved: tort and crime are the same thing seen from different sides.', [
      ['What differs?', ['Who brings the case, the standard of proof and the remedy', 'Nothing', 'Only names'], 'Differences.'],
      ['Can one act be both?', ['Yes', 'No', 'Only crimes'], 'Overlap.'],
    ]],
    [['What are the elements of negligence?', ['Duty, breach and damage', 'Intent and motive', 'Offer and acceptance'], 'Elements.'],
     ['What is the criminal standard of proof?', ['Beyond reasonable doubt', 'Balance of probabilities', 'Suspicion'], 'Standard.']]),
  S('Procedure, evidence and the moot', [
    'Procedure is the order in which a case proceeds: pleadings that state the claims, disclosure, trial, judgment.',
    'Evidence is what proves facts: witnesses, documents, and the record. Hearsay and relevance are governed by rules.',
    'In moot argument counsel for each side states the issue, the rule, its application and the conclusion, and answers the bench.',
  ], 'Reading: pleadings; evidence and the record; moot structure.',
    ['Counsel opens by attacking the other side\'s character rather than stating the issue. How should the bench respond?', [
      ['Allow it; rhetoric is advocacy.', 'Advocacy addresses issues and evidence, not irrelevant character.', 'Persuasion.'],
      ['Direct counsel to the issue and the evidence.', 'Yes. Moot argument is structured.', 'Strict.'],
      ['Rule against that side at once.', 'Premature.', 'Punish.'],
    ], 1],
    ['Pleading: plaintiff claims delivery of 100 sacks; defendant says 80 were delivered and 20 refused as damp.', [
      ['What is the issue?', ['Whether 20 sacks were rightly refused', 'The price of flour', 'The weather'], 'Issue.'],
      ['What evidence matters?', ['The contract terms, inspection records and witnesses', 'Rumours', 'Character'], 'Evidence.'],
    ]],
    ['Resolved: procedure is mere formality.', [
      ['What does procedure secure?', ['Fair notice, order and a reliable record', 'Delay only', 'Nothing'], 'Fairness.'],
      ['Can formality be abused?', ['Yes, but the remedy is reform', 'No', 'Yes, abolish it'], 'Reform.'],
    ]],
    [['What do pleadings do?', ['State the claims and defences', 'Decide the case', 'Summon juries'], 'Pleadings.'],
     ['What is the order of a moot argument?', ['Issue, rule, application, conclusion', 'Conclusion first', 'Story only'], 'Structure.']]),
]};

BANK['uni:hist'] = { inst: 'Esopus University', field: 'history of the Republic', sessions: [
  S('The founding', [
    'The Republic began in colonies that grew apart from the distant crown in interest and habit. Charters granted liberties; disputes over taxes and authority strained them.',
    'The break was argued as well as fought. Pamphlets and assemblies debated whether allegiance was owed, and on what terms.',
    'Founding is a process, not a moment: institutions were built over years.',
  ], 'Reading: colonies and charters; the arguments for the break; founding as process.',
    ['A textbook says the founding happened on a single day when independence was declared. Is that a good account?', [
      ['Yes; the declaration is the founding.', 'The declaration is a landmark, but institutions and loyalties formed over years.', 'Simple.'],
      ['No; it marks a moment in a longer process of argument and institution-building.', 'Yes. Process.', 'Complicated.'],
      ['No; founding never happened.', 'Too far.', 'Sceptic.'],
    ], 1],
    ['Source: a colonial petition listing grievances about taxes imposed without the assembly\'s consent.', [
      ['What does the petition show?', ['A dispute over consent and authority', 'A trade dispute only', 'Nothing'], 'Consent.'],
      ['Why read charters?', ['They granted liberties later defended', 'They are decorative', 'They set prices'], 'Liberties.'],
    ]],
    ['Resolved: the founding was inevitable.', [
      ['What does inevitability overlook?', ['Choices and contingencies', 'Nothing', 'Dates'], 'Contingency.'],
      ['What made it likely?', ['Diverging interests and ideas of consent', 'Nothing', 'Weather'], 'Causes.'],
    ]],
    [['What did colonial charters grant?', ['Liberties and forms of government', 'Taxes only', 'Armies'], 'Liberties.'],
     ['Why is founding a process?', ['Institutions and loyalties formed over years', 'It took one day', 'It never ended'], 'Process.']]),
  S('The first Congress and the Charter debates', [
    'The first Congress gathered representatives of the states to govern together. It had to decide how states large and small would be represented.',
    'The Charter debates set those who feared a strong central power against those who feared a weak union.',
    'Compromise shaped the chambers: one representing people, one representing states.',
  ], 'Reading: representation; central power vs union; compromise.',
    ['A small state delegate fears that representation by population alone will leave small states voiceless. A large state delegate calls equality of states unfair to the many. How was this resolved?', [
      ['By population alone.', 'That left small states fearful.', 'Majority.'],
      ['By a compromise giving one chamber to population and one to states.', 'Yes. Two chambers.', 'Compromise pleases none.'],
      ['By leaving the union.', 'That ended debate by ending union.', 'Exit.'],
    ], 1],
    ['Debate extract: "A government too strong will swallow the states; too weak will fail against enemies."', [
      ['What tension does it express?', ['Between central power and state liberty', 'Between rich and poor only', 'Between town and country'], 'Tension.'],
      ['What did the compromise produce?', ['Two chambers', 'A king', 'No legislature'], 'Bicameral.'],
    ]],
    ['Resolved: compromise is a failure of principle.', [
      ['What can compromise achieve?', ['Agreement that lets a union work', 'Nothing', 'Betrayal'], 'Agreement.'],
      ['When is compromise wrong?', ['When it sacrifices fundamental rights', 'Always', 'Never'], 'Limits.'],
    ]],
    [['How did the Charter compromise shape the Congress?', ['One chamber by population, one by states', 'One chamber only', 'A monarchy'], 'Two chambers.'],
     ['What did opponents of a strong centre fear?', ['Loss of state liberty', 'High prices', 'Foreign trade'], 'Liberty.']]),
  S('The river towns', [
    'Esopus and the river towns grew where trade met water. Mills used the current; wharves loaded grain and timber.',
    'Town government grew with commerce: markets regulated, wharves maintained, disputes settled.',
    'Rivers connected the interior to the ports and the ports to the world.',
  ], 'Reading: trade and mills; town government; rivers as connections.',
    ['A historian claims the river towns grew rich only because of their merchants. What might this leave out?', [
      ['Nothing.', 'Farmers, millers, boatmen and the river itself contributed.', 'Merchants.'],
      ['The producers, labourers and the geography that made trade possible.', 'Yes. Many causes.', 'Detail.'],
      ['The weather.', 'Minor.', 'Weather.'],
    ], 1],
    ['Town record: wharf fees collected; mill licences granted; market days fixed.', [
      ['What does the record show?', ['Town government regulating commerce', 'A war', 'A church'], 'Regulation.'],
      ['Why did towns grow by rivers?', ['Water power and transport', 'Scenery', 'Defence only'], 'River.'],
    ]],
    ['Resolved: geography determines history.', [
      ['What else shapes history?', ['Choices, institutions and people', 'Nothing', 'Only geography'], 'Agency.'],
      ['Does geography matter?', ['Yes, it sets conditions', 'No', 'Only it matters'], 'Conditions.'],
    ]],
    [['What powered mills in the river towns?', ['The current', 'Coal only', 'Wind only'], 'Water.'],
     ['What did rivers connect?', ['The interior to ports', 'Nothing', 'Only towns to farms'], 'Connection.']]),
  S('Wars, reform and the franchise', [
    'The Republic\'s wars had causes in trade, territory and alliance, and settlements that redrew obligations.',
    'Reform widened the franchise: property qualifications were lowered and removed, and more citizens voted.',
    'Each widening was argued: who was fit to vote, and who decided.',
  ], 'Reading: causes and settlements; widening franchise; arguments.',
    ['A reformer argues that only property owners have a stake and should vote. A labourer replies that he pays taxes and serves in the militia. Who has the stronger case?', [
      ['The reformer; property is the stake.', 'Taxes and service are stakes too.', 'Property.'],
      ['The labourer; contribution to the Republic is not measured by property alone.', 'Yes. Stake is broader.', 'Radical.'],
      ['Neither; voting should be by lot.', 'Not the debate.', 'Lot.'],
    ], 1],
    ['Franchise law timeline: property qualification; taxpaying qualification; adult male citizens; later extensions.', [
      ['What trend does it show?', ['Widening of the franchise', 'Narrowing', 'No change'], 'Widening.'],
      ['What ends a war formally?', ['A settlement or treaty', 'A battle', 'An election'], 'Settlement.'],
    ]],
    ['Resolved: widening the franchise always improves government.', [
      ['What does it improve?', ['Representation and legitimacy', 'Nothing', 'Everything automatically'], 'Legitimacy.'],
      ['What else matters?', ['Education, institutions and rights', 'Nothing', 'Only voting'], 'Institutions.'],
    ]],
    [['What is the franchise?', ['The right to vote', 'A trading privilege only', 'A military rank'], 'Vote.'],
     ['What ends a war formally?', ['A settlement', 'A battle', 'A parade'], 'Settlement.']]),
  S('Industry and labour', [
    'Mills and railways changed work: from workshops to factories, from seasonal rhythms to the clock.',
    'Workers organised in unions to bargain over wages, hours and safety.',
    'Industry brought wealth and hardship together; reform addressed hours and conditions.',
  ], 'Reading: factory work; unions; reform.',
    ['A mill owner says unions interfere with free contract. A union says individual workers cannot bargain equally. How should a historian weigh this?', [
      ['Side with the owner; contract is free.', 'Freedom of contract assumes equal bargaining.', 'Freedom.'],
      ['Examine the conditions and bargaining power of each side.', 'Yes. Evidence.', 'Both sides.'],
      ['Ignore both.', 'No.', 'Neutral.'],
    ], 1],
    ['Factory rules: gates locked at dawn; fines for lateness; children employed.', [
      ['What do the rules show?', ['Strict discipline and child labour', 'Leisure', 'Union control'], 'Conditions.'],
      ['What did unions seek?', ['Better wages, hours and safety', 'Ownership of railways', 'War'], 'Bargaining.'],
    ]],
    ['Resolved: industrialisation was progress.', [
      ['Progress for whom?', ['Benefits and costs fell differently on different people', 'Everyone equally', 'Nobody'], 'Distribution.'],
      ['What did it bring?', ['Wealth and hardship', 'Only wealth', 'Only hardship'], 'Both.'],
    ]],
    [['What did unions do?', ['Bargained collectively over wages, hours and safety', 'Ran mills', 'Collected taxes'], 'Unions.'],
     ['What changed with factory work?', ['Work governed by the clock', 'Nothing', 'Seasons'], 'Clock.']]),
  S('Historiography and sources', [
    'Historians interpret sources, and interpretations change as new sources and questions arise.',
    'Every source has an author and a purpose; bias is not a reason to discard it but to read it carefully.',
    'The historian\'s craft is to weigh sources, compare them, and argue from evidence.',
  ], 'Reading: interpretation; authorship and bias; weighing evidence.',
    ['A memoir by a defeated general blames his subordinates. A student says it is biased and useless. Is it?', [
      ['Yes; biased sources are useless.', 'Bias informs how to read, not whether to read.', 'Discard.'],
      ['No; it reveals how he wished to be seen and can be checked against others.', 'Yes. Read carefully.', 'Trust.'],
      ['It is true because he was there.', 'Presence is not impartiality.', 'Witness.'],
    ], 1],
    ['Two histories of the same reform: one written by a supporter, one by an opponent.', [
      ['How should they be used?', ['Compared, with attention to each author\'s purpose', 'Pick one', 'Discard both'], 'Compare.'],
      ['What is historiography?', ['The study of how history is written', 'A list of dates', 'A chronicle'], 'Historiography.'],
    ]],
    ['Resolved: history is simply the facts.', [
      ['What does that overlook?', ['Selection and interpretation', 'Nothing', 'Dates'], 'Interpretation.'],
      ['Are there facts?', ['Yes, but they are selected and interpreted', 'No', 'Only facts'], 'Facts.'],
    ]],
    [['Why note a source\'s author and purpose?', ['To judge how to read it', 'For citation style only', 'No reason'], 'Purpose.'],
     ['What is bias a reason to do?', ['Read carefully, not discard', 'Discard', 'Believe'], 'Care.']]),
]};

BANK['uni:econ'] = { inst: 'Esopus University', field: 'political economy and public finance', sessions: [
  S('Prices and the grain trade', [
    'Price is set where buyers and sellers meet. When grain is plentiful after harvest, sellers compete and prices fall; when it is scarce in spring, buyers compete and prices rise.',
    'The grain merchant who buys cheap at harvest and sells dear in spring is often abused, yet by storing grain he carries it from plenty to scarcity, and smooths the price across the year.',
    'But hoarding in a famine, or combination among dealers, can raise prices beyond what scarcity requires. The economist distinguishes the service from the abuse.',
  ], 'Reading: prices from supply and demand; storage across seasons; speculation and combination.',
    ['After a poor harvest the town council proposes to fix the price of bread at last year\'s level. What is the likely result?', [
      ['Bread stays cheap and plentiful.', 'At a price below what scarcity warrants, sellers supply less and buyers demand more, and queues or shortages follow.', 'The poor are helped.'],
      ['Shortages or queues, unless supply is supplemented, because the fixed price discourages supply.', 'Yes. Price controls change quantities.', 'Heartless.'],
      ['Prices rise anyway.', 'If enforced, the official price does not rise, but the shortage does.', 'Black market.'],
    ], 1],
    ['Market ledger: harvest month, 1,000 sacks offered, price 3 guilders; spring, 400 sacks offered, price 6 guilders.', [
      ['What explains the spring price?', ['Scarcity: fewer sacks offered', 'Merchant greed alone', 'The weather only'], 'Supply.'],
      ['What service does storage provide?', ['Carrying grain from plenty to scarcity', 'Raising prices always', 'Nothing'], 'Smoothing.'],
    ]],
    ['Resolved: speculation in grain is always harmful.', [
      ['When is it useful?', ['When it moves grain from plenty to scarcity', 'Never', 'Always'], 'Storage.'],
      ['When is it harmful?', ['When combined with hoarding or combination in famine', 'Never', 'Always'], 'Abuse.'],
    ]],
    [['What happens to price when supply is scarce and demand steady?', ['It rises', 'It falls', 'It stays'], 'Scarcity.'],
     ['What does a merchant storing grain from harvest to spring do?', ['Carries supply across the seasons', 'Destroys grain', 'Fixes prices'], 'Storage.']]),
  S('The treasury and the debt', [
    'The treasury receives revenue from taxes and duties and pays for the Republic\'s spending. When spending exceeds revenue, it borrows by issuing bonds.',
    'A bond is a promise to repay with interest. Lenders buy bonds if they trust the promise; the interest rate reflects that trust and the competition for funds.',
    'Debt can finance wars and works that taxes alone cannot, but interest must be paid from future revenue. A debt that grows faster than revenue becomes a burden.',
  ], 'Reading: revenue and spending; bonds and interest; trust and burden.',
    ['The treasury proposes to fund a new canal entirely by borrowing, arguing that future tolls will pay. Critics say debt is always dangerous. How should the question be judged?', [
      ['Debt is always dangerous; fund by taxes.', 'Debt can be sound if the investment yields revenue to service it.', 'Prudence.'],
      ['Judge whether the canal\'s future tolls and benefits can service the interest and repayment.', 'Yes. The use of debt matters.', 'Optimism.'],
      ['Borrow regardless; canals are good.', 'Good projects can still be badly financed.', 'Enthusiasm.'],
    ], 1],
    ['Treasury account: revenue 1.2 million guilders; spending 1.5 million; bonds issued 0.3 million at 5 per cent.', [
      ['What is the deficit?', ['0.3 million guilders', '1.5 million', '0.5 million'], 'Spending minus revenue.'],
      ['What is the yearly interest on the new bonds?', ['15,000 guilders', '30,000', '5,000'], '5 per cent of 0.3 million.'],
    ]],
    ['Resolved: a republic should never borrow.', [
      ['When is borrowing justified?', ['For investments or emergencies whose benefits justify future interest', 'Never', 'Always'], 'Purpose.'],
      ['What is the danger?', ['Interest burdens future revenue', 'Nothing', 'Inflation only'], 'Burden.'],
    ]],
    [['How does the treasury borrow?', ['By issuing bonds', 'By printing grain', 'By raising tariffs only'], 'Bonds.'],
     ['What is a deficit?', ['Spending exceeding revenue', 'Revenue exceeding spending', 'A debt repaid'], 'Deficit.']]),
  S('Supply, demand and equilibrium', [
    'The demand curve shows how much buyers will take at each price; it slopes down. The supply curve shows how much sellers will offer; it slopes up.',
    'Equilibrium is where the two meet: the price at which the quantity offered equals the quantity taken.',
    'A shift in supply or demand moves the equilibrium. A bad harvest shifts supply left, and the price rises.',
  ], 'Reading: demand and supply curves; equilibrium; shifts.',
    ['A new mill doubles the cloth offered in the market. What happens to the equilibrium price, other things equal?', [
      ['It rises.', 'More supply tends to lower price.', 'Mills cost money.'],
      ['It falls, as supply shifts outward.', 'Yes. Supply shift.', 'Falls.'],
      ['It stays.', 'Equilibrium moves with supply.', 'Stable.'],
    ], 1],
    ['Table: at 2 guilders demand 100, supply 40; at 4 guilders demand 60, supply 60; at 6 guilders demand 30, supply 90.', [
      ['What is the equilibrium price?', ['4 guilders', '2 guilders', '6 guilders'], 'Where quantities match.'],
      ['What happens at 2 guilders?', ['Excess demand', 'Excess supply', 'Equilibrium'], 'Demand exceeds supply.'],
    ]],
    ['Resolved: prices are set by sellers alone.', [
      ['Who else shapes price?', ['Buyers, through demand', 'Nobody', 'The weather only'], 'Demand.'],
      ['What determines equilibrium?', ['Supply and demand together', 'Sellers', 'Buyers'], 'Both.'],
    ]],
    [['What is market equilibrium?', ['The price where quantity supplied equals quantity demanded', 'The highest price', 'The lowest price'], 'Equilibrium.'],
     ['Which way does the demand curve slope?', ['Down', 'Up', 'Flat'], 'Down.']]),
  S('Money, banking and trade', [
    'Money serves as a medium of exchange, a unit of account and a store of value. Coin, notes and bank credit all serve.',
    'Banks take deposits and lend, creating credit. Confidence keeps deposits in place; a loss of confidence brings runs.',
    'Trade between regions rests on comparative advantage: each gains by producing what it does relatively best, though tariffs can protect particular producers at a cost to others.',
  ], 'Reading: functions of money; banks and credit; comparative advantage and tariffs.',
    ['Manufacturers petition for a tariff on imported cloth, saying it protects jobs. Consumers and exporters object. How should the question be weighed?', [
      ['Grant it; jobs matter.', 'Protection helps some producers but raises prices for consumers and may provoke retaliation against exporters.', 'Jobs.'],
      ['Weigh the gains to protected producers against costs to consumers and exporters.', 'Yes. Distribution of costs and benefits.', 'Complicated.'],
      ['Refuse all tariffs always.', 'There may be reasons, but they must be weighed.', 'Free trade.'],
    ], 1],
    ['Bank statement: deposits 100,000 guilders; loans 80,000; coin reserve 20,000.', [
      ['What happens if many depositors demand coin at once?', ['The reserve may not cover them', 'Nothing', 'Loans increase'], 'Run.'],
      ['What is comparative advantage?', ['Producing what one does relatively best', 'Producing everything', 'Having more money'], 'Relative.'],
    ]],
    ['Resolved: tariffs benefit the nation that imposes them.', [
      ['Who bears costs?', ['Consumers and exporters', 'Nobody', 'Foreigners only'], 'Costs.'],
      ['Who benefits?', ['Protected producers', 'Everyone', 'Nobody'], 'Producers.'],
    ]],
    [['What are the functions of money?', ['Medium of exchange, unit of account, store of value', 'Only payment', 'Only saving'], 'Functions.'],
     ['What is a bank run?', ['Many depositors withdrawing at once', 'A loan', 'A tariff'], 'Run.']]),
  S('Labour, wages, land and rent', [
    'Wages are the price of labour, shaped by demand for workers and the supply of them, and by skill.',
    'Land earns rent because it is scarce and differs in fertility and location. The most fertile land earns more.',
    'Rent rises when demand for land\'s produce rises, and falls when it falls.',
  ], 'Reading: wages and skill; rent and fertility; scarcity.',
    ['A landlord raises rent after grain prices rise, though he has improved nothing. A tenant calls it unjust. What does the economist say?', [
      ['The landlord is unjust.', 'Rent responds to demand for land; justice is a separate question from the mechanism.', 'Unjust.'],
      ['The rise reflects increased demand for land\'s produce; whether it is just is a separate question.', 'Yes. Distinguish mechanism and justice.', 'Evasion.'],
      ['Rent never changes.', 'It does.', 'Fixed.'],
    ], 1],
    ['Two farms: fertile river land rent 10 guilders an acre; poor upland rent 3.', [
      ['Why the difference?', ['Fertility and location', 'The landlord\'s name', 'Chance'], 'Fertility.'],
      ['What raises wages for skilled workers?', ['Demand for their skill', 'Rent', 'Tariffs'], 'Skill.'],
    ]],
    ['Resolved: wages are determined by custom alone.', [
      ['What else determines wages?', ['Supply, demand and skill', 'Nothing', 'Custom only'], 'Market.'],
      ['Does custom matter?', ['Yes, it influences, but markets press', 'No', 'Only custom'], 'Influence.'],
    ]],
    [['What earns rent?', ['Land, especially fertile or well-placed', 'Labour', 'Money only'], 'Land.'],
     ['What affects wages?', ['Supply, demand and skill', 'Only custom', 'Only rent'], 'Wages.']]),
  S('Public finance and the budget', [
    'Public finance concerns how the Republic raises revenue and how it spends it. Taxes may fall on land, income, goods or trade.',
    'A good tax is judged by its yield, its fairness, its cost of collection and its effects on work and trade.',
    'The budget sets out revenue and spending, and the Congress appropriates. A budget is a statement of priorities.',
  ], 'Reading: kinds of taxes; criteria; the budget.',
    ['To close a deficit the treasury proposes a tax on bread, which yields much but falls heavily on the poor. An alternative taxes land. Which is fairer, and how do you judge?', [
      ['The bread tax; it yields much.', 'Yield is one criterion; fairness is another.', 'Yield.'],
      ['The land tax is likely fairer, falling less heavily on the poor, though its effects need weighing.', 'Yes. Judge by several criteria.', 'Landowners object.'],
      ['Neither; cut all spending.', 'Cuts have their own effects.', 'Austerity.'],
    ], 1],
    ['Budget: revenue from duties 400, land tax 300, excise 200; spending: army 450, roads 200, schools 150, debt interest 100.', [
      ['Is the budget balanced?', ['Yes; revenue 900 equals spending 900', 'No, deficit', 'No, surplus'], 'Both 900.'],
      ['What does the largest spending item show?', ['Priority given to the army', 'Schools first', 'Debt first'], 'Priorities.'],
    ]],
    ['Resolved: taxes should be judged only by the revenue they raise.', [
      ['What other criteria matter?', ['Fairness, collection cost and effects', 'None', 'Only yield'], 'Criteria.'],
      ['Why fairness?', ['Burdens should be justly shared', 'It raises yield', 'No reason'], 'Justice.'],
    ]],
    [['What is a budget?', ['A statement of planned revenue and spending', 'A tax', 'A loan'], 'Budget.'],
     ['Who appropriates public money?', ['The Congress', 'The banks', 'The army'], 'Congress.']]),
]};

BANK['uni:nat'] = { inst: 'Esopus University', field: 'natural philosophy', sessions: [
  S('Motion and force', [
    'A body at rest stays at rest, and a body in motion continues in a straight line at constant speed, unless a force acts on it.',
    'Force changes motion: the acceleration is proportional to the force and inversely proportional to the mass.',
    'To every action there is an equal and opposite reaction.',
  ], 'Reading: inertia; force, mass and acceleration; action and reaction.',
    ['A horse pulls a cart. A student says the cart pulls back equally, so the two forces cancel and nothing can move. Where is the error?', [
      ['There is none; nothing moves.', 'Carts move.', 'Logic.'],
      ['The forces act on different bodies: the horse pulls the cart, the cart pulls the horse; the horse pushes the ground.', 'Yes. Action and reaction act on different bodies.', 'Subtle.'],
      ['The cart pulls less.', 'They are equal.', 'Unequal.'],
    ], 1],
    ['Experiment: a cart of mass 2 pushed with force 6; another of mass 4 pushed with force 6.', [
      ['Which accelerates more?', ['The lighter cart', 'The heavier', 'Equal'], 'Less mass.'],
      ['What is inertia?', ['The tendency to keep rest or uniform motion', 'A force', 'A weight'], 'Inertia.'],
    ]],
    ['Resolved: motion requires a continuous force.', [
      ['What does inertia say?', ['Motion continues without force', 'Motion stops', 'Force is needed'], 'Inertia.'],
      ['Why do moving things stop?', ['Friction and other forces', 'Lack of force', 'Time'], 'Friction.'],
    ]],
    [['What does a force do to motion?', ['Changes it', 'Nothing', 'Stops it always'], 'Change.'],
     ['What is the reaction to an action?', ['Equal and opposite', 'Smaller', 'None'], 'Third law.']]),
  S('Light, lenses and heat', [
    'Light bends when it passes from one medium to another: refraction. A lens uses refraction to focus light.',
    'A convex lens converges rays to a focus; a concave lens diverges them.',
    'Heat expands most substances, and engines use the expansion of steam to do work.',
  ], 'Reading: refraction; convex and concave lenses; expansion and engines.',
    ['A student says a magnifying glass makes things bigger by adding light. What is the better explanation?', [
      ['It adds light.', 'It bends light, not adds it.', 'Brighter.'],
      ['It refracts rays so that the eye sees a magnified image.', 'Yes. Refraction.', 'Complicated.'],
      ['It heats the object.', 'No.', 'Heat.'],
    ], 1],
    ['Bench: convex lens, candle, screen; sharp image when screen is at a certain distance.', [
      ['What kind of lens converges rays?', ['Convex', 'Concave', 'Flat'], 'Convex.'],
      ['What does heat do to most substances?', ['Expands them', 'Contracts them', 'Nothing'], 'Expansion.'],
    ]],
    ['Resolved: heat is a substance that flows.', [
      ['What view replaced it?', ['Heat as motion or energy', 'Heat as fluid', 'None'], 'Energy.'],
      ['What did the substance view explain?', ['Some flows of heat', 'Everything', 'Nothing'], 'Partial.'],
    ]],
    [['What is refraction?', ['The bending of light between media', 'Reflection', 'Absorption'], 'Bending.'],
     ['What does a concave lens do?', ['Diverges rays', 'Converges rays', 'Nothing'], 'Diverges.']]),
  S('Electricity, magnetism and chemistry of the air', [
    'Electric charge attracts and repels; current flows in a circuit. A current deflects a compass needle, linking electricity and magnetism.',
    'Air is a mixture of gases. Combustion consumes part of the air, and respiration likewise.',
    'Careful weighing showed that burning adds weight by combining with part of the air.',
  ], 'Reading: charge and current; compass; gases, combustion and respiration.',
    ['A candle burns under a jar until it goes out. A student says the air is used up. Is that accurate?', [
      ['Yes; all the air is used.', 'Only part of the air is consumed; the rest remains.', 'Out.'],
      ['No; only part of the air, the part that supports combustion, is consumed.', 'Yes. Mixture.', 'Part.'],
      ['No; air is unchanged.', 'It changes.', 'Unchanged.'],
    ], 1],
    ['Experiment: wire carrying current near a compass; needle deflects.', [
      ['What does the deflection show?', ['A link between electricity and magnetism', 'The compass is broken', 'Heat'], 'Link.'],
      ['What is air?', ['A mixture of gases', 'A single element', 'Empty'], 'Mixture.'],
    ]],
    ['Resolved: electricity and magnetism are unrelated.', [
      ['What shows the link?', ['Current deflecting a compass', 'Nothing', 'Lightning'], 'Deflection.'],
      ['Why did it matter?', ['It founded electromagnetism', 'It did not', 'For compasses only'], 'Importance.'],
    ]],
    [['What does a current do to a nearby compass?', ['Deflects it', 'Nothing', 'Breaks it'], 'Deflects.'],
     ['Is air a single substance?', ['No, a mixture', 'Yes', 'It is empty'], 'Mixture.']]),
  S('Astronomy and the seasons', [
    'The Earth turns daily and orbits the Sun yearly. The seasons come from the tilt of the Earth\'s axis, not from distance.',
    'The Moon shines by reflected sunlight, and its phases follow its position relative to Sun and Earth.',
    'Planets move against the stars, sometimes appearing to loop backward.',
  ], 'Reading: rotation and orbit; tilt and seasons; phases.',
    ['A student says summer comes because the Earth is nearer the Sun. How do you answer?', [
      ['Agree.', 'Distance varies little, and the hemispheres have opposite seasons.', 'Nearer.'],
      ['The tilt of the axis makes sunlight fall more directly and days longer in summer.', 'Yes. Tilt.', 'Tilt.'],
      ['The Sun gets hotter.', 'No.', 'Hotter.'],
    ], 1],
    ['Observation: full moon rises at sunset; new moon not seen.', [
      ['Why does the Moon shine?', ['Reflected sunlight', 'Its own fire', 'Earth\'s light only'], 'Reflection.'],
      ['What causes seasons?', ['The tilt of the axis', 'Distance', 'Clouds'], 'Tilt.'],
    ]],
    ['Resolved: the heavens are unchanging.', [
      ['What changes?', ['Planets move; comets appear', 'Nothing', 'Only the Moon'], 'Change.'],
      ['What is regular?', ['Orbits and cycles', 'Nothing', 'Everything'], 'Regularity.'],
    ]],
    [['What causes the seasons?', ['The tilt of the Earth\'s axis', 'Distance from the Sun', 'The Moon'], 'Tilt.'],
     ['Why does the Moon shine?', ['It reflects sunlight', 'It burns', 'It glows'], 'Reflection.']]),
  S('Fluids and the laboratory method', [
    'Pressure in a fluid increases with depth and acts in all directions. Buoyancy equals the weight of fluid displaced.',
    'The laboratory method measures, controls and repeats. Error is estimated and reported honestly.',
    'A result that cannot be repeated is not yet a result.',
  ], 'Reading: pressure and buoyancy; measurement, controls, repetition.',
    ['A student\'s experiment gives the expected result once, but fails twice after. He proposes to report only the first. What should he do?', [
      ['Report the first.', 'Selective reporting is dishonest.', 'It worked.'],
      ['Report all trials and investigate the differences.', 'Yes. Honest results.', 'Messy.'],
      ['Repeat until it works and report that.', 'Same problem.', 'Persist.'],
    ], 1],
    ['Tank: pressure measured at 1 m and 3 m depth.', [
      ['Where is pressure greater?', ['At 3 m', 'At 1 m', 'Equal'], 'Depth.'],
      ['What does buoyancy equal?', ['The weight of fluid displaced', 'The weight of the object', 'Zero'], 'Archimedes.'],
    ]],
    ['Resolved: a single careful experiment establishes a truth.', [
      ['What else is needed?', ['Repetition and independent checks', 'Nothing', 'Authority'], 'Repetition.'],
      ['Why?', ['To rule out error', 'Tradition', 'No reason'], 'Error.'],
    ]],
    [['How does pressure change with depth?', ['It increases', 'It decreases', 'It stays'], 'Depth.'],
     ['What makes a result reliable?', ['Repetition and controls', 'One trial', 'Authority'], 'Repetition.']]),
  S('Measurement, error and honest results', [
    'Every measurement has uncertainty. Instruments have limits, and observers differ.',
    'Repeating measurements and averaging reduces random error; systematic error needs calibration.',
    'Honest reporting gives the uncertainty with the result.',
  ], 'Reading: uncertainty; random and systematic error; reporting.',
    ['A balance always reads 2 grams heavy. A student averages many readings to remove the error. Does averaging help?', [
      ['Yes; averaging removes all error.', 'Averaging reduces random error, not a systematic offset.', 'Many readings.'],
      ['No; the systematic error must be corrected by calibration.', 'Yes. Calibrate.', 'Calibrate.'],
      ['Ignore it.', 'No.', 'Ignore.'],
    ], 1],
    ['Readings: 10.1, 9.9, 10.0, 10.2, 9.8.', [
      ['What is the average?', ['10.0', '10.1', '9.9'], 'Average.'],
      ['What reduces random error?', ['Repeating and averaging', 'One reading', 'Rounding'], 'Averaging.'],
    ]],
    ['Resolved: better instruments remove the need to consider error.', [
      ['Do they?', ['They reduce but do not remove uncertainty', 'Yes', 'No instruments help'], 'Limits.'],
      ['What remains?', ['Reporting uncertainty', 'Nothing', 'Guessing'], 'Report.'],
    ]],
    [['What does averaging reduce?', ['Random error', 'Systematic error', 'Nothing'], 'Random.'],
     ['How is systematic error corrected?', ['By calibration', 'By averaging', 'By ignoring'], 'Calibration.']]),
]};

// ================================================================ St. Brigid Catholic College
BANK['cath:theology'] = { inst: 'St. Brigid Catholic College', field: 'theology and moral philosophy', sessions: [
  S('Faith and reason', [
    'Faith and reason are not rivals. Reason examines what observation and argument can establish; faith receives what is revealed and seeks to understand it.',
    'Reason can show that belief is not contrary to what is known, and can clarify what is believed. It cannot by itself produce the assent of faith, which is a free response.',
    'A faith that refuses questions becomes brittle; a reason that refuses anything beyond measurement becomes narrow. The college asks you to practise both.',
  ], 'Reading: reason examines and clarifies; faith assents freely; each guards the other from excess.',
    ['A student says: "If I could prove it, I would not need faith; so faith is believing without reasons." How do you respond?', [
      ['Agree; faith begins where reasons end.', 'Faith is not opposed to reasons; believers have always given reasons for the hope that is in them, even though faith goes beyond proof.', 'It is honest.'],
      ['Disagree; faith is not against reason, but a trust that rests on grounds without being compelled by demonstration.', 'Yes. Trust can be reasonable without being forced.', 'That sounds like proof.'],
      ['Say the question should not be asked.', 'Refusing the question makes faith brittle.', 'Reverence.'],
    ], 1],
    ['A passage for discussion: a teacher invites students to "give reasons for the hope that is in you," and to do so "with gentleness."', [
      ['What does the invitation assume about faith?', ['That it can be spoken about with reasons', 'That it must be proved', 'That it is private only'], 'Reasons can be given.'],
      ['Why "with gentleness"?', ['Because the manner of argument respects the hearer', 'Because reasons are weak', 'Because debate is forbidden'], 'Manner matters.'],
    ]],
    ['Resolved: reason alone is sufficient for a good life.', [
      ['What can reason establish?', ['Much about the world and about ethics', 'Nothing', 'Everything'], 'Reason\'s reach.'],
      ['What may it leave open?', ['Questions of ultimate meaning and grace', 'Nothing', 'Everything'], 'Limits.'],
    ]],
    [['Are faith and reason rivals?', ['No; they can support and clarify each other', 'Yes, always', 'Only in science'], 'Not rivals.'],
     ['Can reason compel the assent of faith?', ['No; faith is a free response', 'Yes', 'Only with evidence'], 'Free assent.']]),
  S('Reading Scripture with care', [
    'A text is read well when it is read in its context: who wrote, to whom, in what circumstances, and in what kind of writing.',
    'Genre matters. Poetry, parable, law, history and letter each speak in their own way; a parable is not a newspaper report, and a psalm is not a statute.',
    'Careful interpretation asks what the passage meant to those who first received it, and then what it asks of readers now.',
  ], 'Reading: authorship, audience, context and genre; meaning then and now.',
    ['A classmate reads a parable about wages and concludes it teaches economics. Another says it is about grace. How should the class proceed?', [
      ['Accept the economic reading; the words mention wages.', 'Details in a parable serve its point; the genre must be considered.', 'Literal.'],
      ['Ask what kind of story a parable is and what its hearers would have understood it to address.', 'Yes. Genre and audience guide reading.', 'Avoids the words.'],
      ['Say both are equally right and stop.', 'Charity does not replace interpretation.', 'Tolerance.'],
    ], 1],
    ['A letter opens by naming its sender and the community addressed, and refers to a dispute among them.', [
      ['What does the opening tell the reader?', ['Who wrote, to whom, and hints at the occasion', 'Nothing', 'The date only'], 'Context.'],
      ['Why does genre matter?', ['Different kinds of writing speak differently', 'It does not', 'Only for poetry'], 'Genre.'],
    ]],
    ['Resolved: Scripture should be read literally in every passage.', [
      ['What does "literally" overlook?', ['Genre: poetry and parable', 'Nothing', 'History'], 'Genre.'],
      ['What is the literal sense properly?', ['The meaning the words convey in their kind of writing', 'Word-for-word always', 'Any meaning'], 'Sense.'],
    ]],
    [['What should a reader consider first?', ['Context: author, audience, occasion and genre', 'Only the last verse', 'The page number'], 'Context.'],
     ['Is a parable read like a statute?', ['No; each genre speaks in its own way', 'Yes', 'Only in court'], 'Genre.']]),
  S('Natural law and conscience', [
    'Natural law is the claim that reason can discern moral principles rooted in human nature: that good is to be done and evil avoided, and that certain goods, life, truth, community, are to be respected.',
    'Conscience is the judgment of reason by which a person applies moral knowledge to a particular act. It must be formed, by study, counsel and honest reflection.',
    'Authority has limits: a command that requires wrongdoing does not bind the conscience, but conscience is not a licence for whim.',
  ], 'Reading: principles discerned by reason; conscience formed and applied; limits of authority.',
    ['An official is ordered to falsify a record to protect a superior. He says his conscience is troubled, but obedience is a duty. What does a formed conscience require?', [
      ['Obey; obedience is a duty.', 'Obedience does not extend to doing wrong.', 'Duty.'],
      ['Refuse to falsify, since conscience judges the act wrong, and accept the consequences honestly.', 'Yes. Authority does not bind to wrongdoing.', 'Disobedience.'],
      ['Falsify it but feel sorry.', 'Regret does not change the act.', 'Feeling.'],
    ], 1],
    ['Case: a nurse must decide whether to tell a patient a hard truth that the family asks her to hide.', [
      ['What must conscience weigh?', ['The duty to truth and the good of the patient, with care for how truth is told', 'Only the family\'s wishes', 'Only convenience'], 'Formation.'],
      ['What forms conscience?', ['Study, counsel and honest reflection', 'Mood', 'Orders alone'], 'Formation.'],
    ]],
    ['Resolved: conscience is simply what a person feels is right.', [
      ['What is missing?', ['Judgment of reason, formed by truth', 'Nothing', 'Feeling'], 'Reason.'],
      ['Why does it matter?', ['Feelings can err', 'They never err', 'Feelings are irrelevant'], 'Error.'],
    ]],
    [['What is conscience?', ['The judgment of reason applying moral knowledge to an act', 'A feeling', 'An order'], 'Judgment.'],
     ['Does authority bind conscience to do wrong?', ['No', 'Yes', 'Sometimes'], 'Limits.']]),
  S('Justice, the common good and religious liberty', [
    'Justice gives each his due. The common good is the set of conditions that lets all members of a community flourish, not merely the advantage of the majority.',
    'Duties to neighbours and to the Republic follow: honesty in dealings, care for the poor, and participation in public life.',
    'Religious liberty protects conscience in matters of faith: no one should be forced to act against conscience, nor prevented from seeking truth, within just limits of public order.',
  ], 'Reading: justice and the common good; civic duties; liberty of conscience.',
    ['A town proposes to fund a public well in the poor quarter by a levy on all. Some wealthy residents object that they have their own wells. What does the common good suggest?', [
      ['Side with the wealthy; they gain nothing.', 'The common good considers the conditions for all, including those without wells.', 'Property.'],
      ['The well serves the common good, and a fair levy shares the duty.', 'Yes. Common good.', 'Tax.'],
      ['Leave it to charity alone.', 'Charity helps, but public provision may be a duty of justice.', 'Charity.'],
    ], 1],
    ['A petition asks that members of a minority faith be excused from a civic oath phrased in another faith\'s terms, offering a civic affirmation instead.', [
      ['What principle is at stake?', ['Religious liberty and conscience', 'Taxation', 'Defence'], 'Liberty.'],
      ['What limits liberty?', ['Just requirements of public order', 'None', 'The majority\'s preference alone'], 'Limits.'],
    ]],
    ['Resolved: the common good is whatever the majority wants.', [
      ['How does it differ?', ['It concerns conditions for all, including minorities', 'It does not', 'It is the same'], 'All.'],
      ['Why does the difference matter?', ['Majorities can neglect minorities', 'It does not', 'Majorities are always right'], 'Protection.'],
    ]],
    [['What does justice give?', ['To each his due', 'To each the same always', 'To the strongest'], 'Due.'],
     ['What does religious liberty protect?', ['Conscience in matters of faith', 'Property', 'Trade'], 'Conscience.']]),
  S('Ethics of public service', [
    'Public office is a trust. The official acts for the common good, not for private gain or party advantage.',
    'Means and ends: a good end does not justify any means. Lying, bribery and coercion corrupt the service even when aimed at good results.',
    'Responsibility includes answering for decisions, keeping promises, and avoiding conflicts of interest.',
  ], 'Reading: office as trust; means and ends; accountability and conflicts.',
    ['A mayor can secure funds for a hospital by quietly promising a contract to a donor\'s firm. The hospital is badly needed. May she?', [
      ['Yes; the hospital serves the poor.', 'A good end does not justify corrupt means.', 'Hospital.'],
      ['No; the bargain corrupts public trust, and funds should be sought honestly.', 'Yes. Means matter.', 'Idealism.'],
      ['Yes, if nobody finds out.', 'Secrecy does not make it right.', 'Secrecy.'],
    ], 1],
    ['Case: a councillor votes on a contract for a company in which his brother holds shares.', [
      ['What is the issue?', ['Conflict of interest', 'Procedure only', 'Nothing'], 'Conflict.'],
      ['What should he do?', ['Declare the interest and withdraw from the vote', 'Vote quietly', 'Vote for his brother'], 'Declare.'],
    ]],
    ['Resolved: in public life, results are all that matter.', [
      ['What do results overlook?', ['The means and the trust', 'Nothing', 'Everything'], 'Means.'],
      ['Why does trust matter?', ['Public service depends on it', 'It does not', 'Only for elections'], 'Trust.'],
    ]],
    [['What is public office?', ['A trust for the common good', 'A private possession', 'A reward'], 'Trust.'],
     ['Does a good end justify any means?', ['No', 'Yes', 'In emergencies always'], 'Means.']]),
  S('Seminar: a difficult choice', [
    'Some choices set principles against each other: truth against kindness, loyalty against justice, safety against liberty.',
    'A difficult choice is examined by naming the principles, the persons affected, and the consequences, and by asking which duty is weightier here.',
    'Reasonable people may differ; the task is to give reasons, not merely to assert.',
  ], 'Reading: conflicting principles; naming duties and consequences; giving reasons.',
    ['A friend asks you to keep secret that he cheated in an examination, which cost another student a prize. What do you do?', [
      ['Keep the secret; loyalty to a friend is absolute.', 'Loyalty matters, but not at the cost of another\'s due.', 'Friendship.'],
      ['Urge him to confess, and if he will not, consider the duty to the wronged student.', 'Yes. Weigh loyalty and justice.', 'Betrayal.'],
      ['Report him at once without speaking to him.', 'Speaking to him first respects friendship.', 'Justice.'],
    ], 1],
    ['Case: a town must choose between closing a bridge for safety and keeping it open for farmers\' harvest.', [
      ['Which principles conflict?', ['Safety and livelihood', 'None', 'Only cost'], 'Conflict.'],
      ['What helps decide?', ['Weighing the risks, alternatives and persons affected', 'Coin toss', 'Loudest voice'], 'Reasons.'],
    ]],
    ['Resolved: moral dilemmas have no better answers, only different ones.', [
      ['Can reasons make one answer better?', ['Yes, often', 'No', 'Always'], 'Reasons.'],
      ['Why do people differ?', ['Principles weigh differently in hard cases', 'They are careless', 'No reason'], 'Difference.'],
    ]],
    [['What is the first step in a difficult choice?', ['Name the principles and persons affected', 'Decide quickly', 'Ask the majority'], 'Naming.'],
     ['Can loyalty override justice?', ['Not absolutely; duties must be weighed', 'Always', 'Never'], 'Weighing.']]),
]};

BANK['cath:history'] = { inst: 'St. Brigid Catholic College', field: 'church and republic history', sessions: [
  S('The first communities', [
    'The first parishes were more than places of worship: they kept schools, cared for the sick, and organised mutual aid among neighbours.',
    'Parish registers recorded baptisms, marriages and burials, and became a record of the community\'s life.',
    'Mutual aid societies grew from these communities, pooling small contributions against illness and death.',
  ], 'Reading: parishes, schools, mutual aid; registers as records.',
    ['A historian treats parish registers only as religious records. What might that miss?', [
      ['Nothing.', 'They record births, marriages, deaths, occupations and migrations.', 'Religious.'],
      ['Their value as social records of families and communities.', 'Yes. Social history.', 'Secular.'],
      ['Their religious meaning.', 'It matters too.', 'Both.'],
    ], 1],
    ['Register entry: "Buried, a boatman, aged 40; the society paid for the coffin."', [
      ['What does it show?', ['Mutual aid in practice', 'Only a death', 'A tax'], 'Aid.'],
      ['What else did parishes keep?', ['Schools', 'Armies', 'Banks only'], 'Schools.'],
    ]],
    ['Resolved: mutual aid was charity, not community.', [
      ['What distinguishes community?', ['Members contributing and receiving as neighbours', 'Nothing', 'Money'], 'Reciprocity.'],
      ['Is charity part of it?', ['Yes', 'No', 'Only charity'], 'Both.'],
    ]],
    [['What did mutual aid societies do?', ['Pooled contributions against illness and death', 'Collected taxes', 'Built forts'], 'Aid.'],
     ['What do parish registers record?', ['Baptisms, marriages and burials', 'Laws', 'Prices only'], 'Records.']]),
  S('The founding generation and education', [
    'Many in the founding generation held religious convictions and argued about civic questions in public.',
    'They debated how faith and republican government should relate, often defending liberty of conscience.',
    'Colleges and schools grew, founded by churches, towns and benefactors, widening education.',
  ], 'Reading: conviction and civic argument; liberty of conscience; growth of colleges.',
    ['A textbook says the founders were all of one mind on religion and government. Is that likely?', [
      ['Yes; founders agree.', 'Debates show disagreement.', 'Unity.'],
      ['No; they argued among themselves, including about conscience and establishment.', 'Yes. Debate.', 'Division.'],
      ['They had no views.', 'They did.', 'None.'],
    ], 1],
    ['College charter: founded by a benefactor "for the education of youth in letters and good conduct."', [
      ['What does it show?', ['Education founded for letters and conduct', 'A military order', 'A trade'], 'Education.'],
      ['What did founders debate?', ['Faith, conscience and government', 'Nothing', 'Only taxes'], 'Debate.'],
    ]],
    ['Resolved: religion and republican government cannot coexist.', [
      ['What does history show?', ['They coexisted, with debates and settlements', 'They cannot', 'They are identical'], 'Coexistence.'],
      ['What helped?', ['Liberty of conscience', 'Force', 'Silence'], 'Liberty.'],
    ]],
    [['What did many founders defend?', ['Liberty of conscience', 'Established uniformity only', 'No religion'], 'Conscience.'],
     ['Who founded colleges?', ['Churches, towns and benefactors', 'Only the army', 'Only merchants'], 'Founders.']]),
  S('Conscience in public life', [
    'People of conscience have disagreed in public life, and institutions have had to hold disagreement without breaking.',
    'Rights protect the dissenter; institutions give disagreement a peaceful form.',
    'Conscience in public life requires both conviction and respect for others\' convictions.',
  ], 'Reading: disagreement; rights and institutions; conviction with respect.',
    ['A legislator believes a measure is gravely wrong but it has passed lawfully. May he undermine it by unlawful means?', [
      ['Yes; conscience demands it.', 'Conscience does not license unlawful undermining in a lawful order; lawful opposition remains.', 'Conviction.'],
      ['No; he may oppose it lawfully, argue, and seek change through institutions.', 'Yes. Institutions.', 'Compromise.'],
      ['He must support it.', 'He need not support it.', 'Conform.'],
    ], 1],
    ['Debate record: two members disagree on a bill; both appeal to conscience; the vote is taken and recorded.', [
      ['What does the recorded vote provide?', ['A peaceful resolution of disagreement', 'Proof of truth', 'Nothing'], 'Resolution.'],
      ['What protects dissenters?', ['Rights', 'Silence', 'Force'], 'Rights.'],
    ]],
    ['Resolved: conviction and tolerance cannot go together.', [
      ['Can they?', ['Yes; holding convictions while respecting others', 'No', 'Only tolerance'], 'Both.'],
      ['What is the danger of each alone?', ['Intolerance or indifference', 'None', 'Both'], 'Balance.'],
    ]],
    [['What gives disagreement a peaceful form?', ['Institutions', 'Force', 'Silence'], 'Institutions.'],
     ['What does conscience in public life require?', ['Conviction and respect', 'Conformity', 'Indifference'], 'Both.']]),
  S('Primary sources and the local archive', [
    'A primary source comes from the time studied: letters, registers, minutes, newspapers.',
    'Reading it means asking who wrote it, why, and what it leaves out.',
    'A local archive lets students build a claim from evidence, citing what they find.',
  ], 'Reading: primary sources; authorship and purpose; claims from evidence.',
    ['A student finds a letter praising a parish school and concludes the school was excellent. What should be asked?', [
      ['Nothing; the letter says so.', 'Who wrote it and why?', 'Praise.'],
      ['Who wrote the letter, to whom, and for what purpose?', 'Yes. Purpose.', 'Doubt.'],
      ['Whether the letter is old.', 'Age is not reliability.', 'Old.'],
    ], 1],
    ['Archive items: school attendance book; benefactor\'s letter; newspaper report of a prize day.', [
      ['Which is a primary source?', ['All three, from the time', 'None', 'Only the newspaper'], 'Primary.'],
      ['How is a claim built?', ['From evidence, cited', 'From opinion', 'From memory'], 'Evidence.'],
    ]],
    ['Resolved: archives tell the truth directly.', [
      ['What mediates?', ['The authors\' purposes and gaps', 'Nothing', 'Dust'], 'Mediation.'],
      ['How to read them?', ['Critically and comparatively', 'Directly', 'Not at all'], 'Critical.'],
    ]],
    [['What is a primary source?', ['A source from the time studied', 'A textbook', 'A modern summary'], 'Primary.'],
     ['What should be asked of a source?', ['Who wrote it, why, and what it leaves out', 'How long it is', 'Its price'], 'Questions.']]),
  S('Reform and service', [
    'Religious communities and reformers worked for the poor: hospitals, orphanages, schools.',
    'Service raised questions of justice: whether charity alone sufficed, or institutions and laws must change.',
    'Reform joined care for persons with efforts to change conditions.',
  ], 'Reading: care for the poor; charity and justice; reform.',
    ['A benefactor funds bread for the poor each winter but opposes any change to wages. Is charity enough?', [
      ['Yes; bread helps.', 'It helps, but leaves the conditions unchanged.', 'Helps.'],
      ['Charity is good, but justice may require addressing wages and conditions.', 'Yes. Charity and justice.', 'Politics.'],
      ['No; charity is useless.', 'Charity is not useless.', 'Dismiss.'],
    ], 1],
    ['Report: an orphanage founded; a petition for factory hours; a hospital ward opened.', [
      ['Which shows reform of conditions?', ['The petition for factory hours', 'The orphanage', 'The ward'], 'Reform.'],
      ['What did service include?', ['Hospitals, orphanages and schools', 'Only preaching', 'Only taxes'], 'Service.'],
    ]],
    ['Resolved: charity and justice are opposed.', [
      ['Are they?', ['No; they complement', 'Yes', 'Only justice'], 'Complement.'],
      ['What does each do?', ['Charity meets need; justice addresses causes', 'Nothing', 'Same'], 'Roles.'],
    ]],
    [['What did reformers work for?', ['Care for the poor and better conditions', 'War', 'Profit'], 'Reform.'],
     ['Is charity alone always sufficient?', ['Not always; justice may require change', 'Yes', 'Never useful'], 'Justice.']]),
  S('Conscience, rights and institutions', [
    'Rights are claims that protect persons; institutions make rights effective.',
    'A right without a remedy is fragile; courts, assemblies and communities provide remedies.',
    'History shows rights widening as institutions changed.',
  ], 'Reading: rights and remedies; institutions; widening.',
    ['A town grants a right of petition but provides no way to hear petitions. Is the right effective?', [
      ['Yes; it is granted.', 'Without a hearing it is fragile.', 'Granted.'],
      ['Not fully; a right needs a remedy.', 'Yes. Remedy.', 'Formalism.'],
      ['No rights exist.', 'They do.', 'Sceptic.'],
    ], 1],
    ['Document: "Every citizen may petition; the council shall hear petitions each month."', [
      ['What makes the right effective?', ['The duty to hear', 'The word petition', 'The paper'], 'Remedy.'],
      ['What makes rights effective?', ['Institutions', 'Declarations alone', 'Custom only'], 'Institutions.'],
    ]],
    ['Resolved: rights are natural and need no institutions.', [
      ['What do institutions add?', ['Protection and remedy', 'Nothing', 'Limits only'], 'Remedy.'],
      ['Are rights only institutional?', ['No; but institutions protect them', 'Yes', 'No'], 'Both.'],
    ]],
    [['What does a right need to be effective?', ['A remedy', 'A seal', 'A speech'], 'Remedy.'],
     ['What provides remedies?', ['Courts, assemblies and communities', 'Nobody', 'Only armies'], 'Institutions.']]),
]};

BANK['cath:literature'] = { inst: 'St. Brigid Catholic College', field: 'literature and rhetoric', sessions: [
  S('Close reading: voice, image and structure', [
    'Close reading attends to the words themselves: the voice that speaks, the images it chooses, and the structure that orders them.',
    'An image carries more than its literal sense; a river may be a river and also time, or change, or danger.',
    'Structure shapes meaning: where a poem turns, what it repeats, how it ends.',
  ], 'Reading: voice, image, structure.',
    ['A poem ends with the line "and the river went on without us." A student says it means the travellers died. Is that the only reading?', [
      ['Yes; it is clear.', 'The line may suggest loss, time passing, or indifference of nature.', 'Clear.'],
      ['No; the image is open, and the reading should be supported by the rest of the poem.', 'Yes. Support from the text.', 'Vague.'],
      ['It means nothing.', 'It means something.', 'Nihilist.'],
    ], 1],
    ['Lines: "The bell rang once for morning, twice for the dead, and then was still."', [
      ['What does the structure of repetition do?', ['Builds expectation and weight', 'Nothing', 'Confuses'], 'Repetition.'],
      ['What is voice?', ['Who speaks in the text', 'The volume', 'The author\'s age'], 'Voice.'],
    ]],
    ['Resolved: a text means whatever the reader feels.', [
      ['What constrains meaning?', ['The words and their context', 'Nothing', 'The author only'], 'Text.'],
      ['Does the reader contribute?', ['Yes, but answerably to the text', 'No', 'Only the reader'], 'Reader.'],
    ]],
    [['What does close reading attend to?', ['Voice, image and structure', 'The author\'s life only', 'The cover'], 'Text.'],
     ['What shapes meaning?', ['Structure', 'Font', 'Length only'], 'Structure.']]),
  S('Rhetoric and evidence', [
    'Rhetoric is the art of persuading by reasons. A claim needs support: evidence, examples, and sound inference.',
    'Appeals to feeling have their place, but cannot replace reasons.',
    'An argument is answered fairly by addressing its strongest form.',
  ], 'Reading: claim and support; appeals; fair reply.',
    ['A speaker argues for a new bridge by describing a child\'s tears at a long ferry wait. Is that sufficient?', [
      ['Yes; it moves the audience.', 'Feeling is not evidence of need or feasibility.', 'Moving.'],
      ['No; it needs evidence of need, cost and benefit.', 'Yes. Evidence.', 'Cold.'],
      ['No rhetoric is valid.', 'Rhetoric with reasons is valid.', 'Reject.'],
    ], 1],
    ['Speech outline: claim; three reasons; evidence for each; reply to objection.', [
      ['What supports a claim?', ['Reasons and evidence', 'Volume', 'Repetition'], 'Support.'],
      ['How is an argument answered fairly?', ['In its strongest form', 'In its weakest', 'By ignoring it'], 'Strongest.'],
    ]],
    ['Resolved: rhetoric is manipulation.', [
      ['When is it?', ['When it persuades without reasons or deceives', 'Always', 'Never'], 'Manipulation.'],
      ['What is good rhetoric?', ['Persuasion by reasons', 'Flattery', 'Shouting'], 'Reasons.'],
    ]],
    [['What does a claim need?', ['Support by reasons and evidence', 'Loud delivery', 'Length'], 'Support.'],
     ['How should an opponent\'s argument be treated?', ['Fairly, in its strongest form', 'Mocked', 'Ignored'], 'Fairly.']]),
  S('Literature and moral choice', [
    'Stories show characters choosing, and show consequences. Readers judge characters and, through them, themselves.',
    'A character\'s choice is understood in its circumstances, motives and results.',
    'Literature does not preach; it lets readers weigh.',
  ], 'Reading: character, choice, consequence, judgment.',
    ['A novel\'s hero lies to save a friend. A reader says he is simply good. Is it simple?', [
      ['Yes; he saved a friend.', 'The lie has its own weight.', 'Good.'],
      ['No; the choice weighs loyalty against truth, and the consequences matter.', 'Yes. Weigh.', 'Harsh.'],
      ['He is simply bad.', 'Too simple.', 'Bad.'],
    ], 1],
    ['Passage: a merchant returns a purse he found, though his family is hungry.', [
      ['What does the choice show?', ['Honesty weighed against need', 'Foolishness only', 'Nothing'], 'Choice.'],
      ['How does literature teach?', ['By letting readers weigh', 'By preaching', 'By rules'], 'Weighing.'],
    ]],
    ['Resolved: literature should teach morals directly.', [
      ['What is lost?', ['The reader\'s own judgment', 'Nothing', 'Plot'], 'Judgment.'],
      ['Can it still form morals?', ['Yes, by reflection', 'No', 'Only directly'], 'Reflection.'],
    ]],
    [['What do stories show?', ['Characters choosing and consequences', 'Only facts', 'Only scenery'], 'Choice.'],
     ['How does literature form judgment?', ['By letting readers weigh', 'By rules', 'By force'], 'Weighing.']]),
  S('The essay workshop', [
    'An essay has a thesis: a claim it will defend. Paragraphs develop it, each with a point and evidence.',
    'Revision improves order, clarity and support. First drafts are beginnings.',
    'Citation credits sources.',
  ], 'Reading: thesis, paragraphs, revision, citation.',
    ['A student\'s essay begins with five paragraphs of background before stating its claim. What would help?', [
      ['Nothing; background is needed.', 'The reader needs to know the claim early.', 'Background.'],
      ['State the thesis early and keep background that serves it.', 'Yes. Thesis.', 'Abrupt.'],
      ['Remove all background.', 'Some may serve.', 'Cut.'],
    ], 1],
    ['Draft thesis: "The river shaped Esopus." Paragraph: lists bridges.', [
      ['Does the paragraph support the thesis?', ['Partly; it needs to show how the river shaped the town', 'Yes fully', 'No'], 'Support.'],
      ['What does revision do?', ['Improves order, clarity and support', 'Changes handwriting', 'Adds length'], 'Revision.'],
    ]],
    ['Resolved: good writing cannot be revised into being.', [
      ['Can revision improve?', ['Yes', 'No', 'Only grammar'], 'Revision.'],
      ['What is talent\'s role?', ['It helps, but revision shapes', 'All', 'None'], 'Both.'],
    ]],
    [['What is a thesis?', ['The claim an essay defends', 'The title', 'The conclusion only'], 'Thesis.'],
     ['Why cite sources?', ['To credit them', 'To lengthen', 'To decorate'], 'Credit.']]),
  S('Speech, listening and research', [
    'A speaker addresses an audience: knows who they are, what they know, what they care about.',
    'Listening well means hearing the argument before answering it.',
    'Research traces sources to their origin and cites them accurately.',
  ], 'Reading: audience; listening; tracing sources.',
    ['In a debate a student interrupts to answer before the other has finished. What is lost?', [
      ['Nothing; speed wins.', 'The argument may be misunderstood.', 'Speed.'],
      ['Understanding of the argument, and fairness.', 'Yes. Listen first.', 'Politeness.'],
      ['Time.', 'Minor.', 'Time.'],
    ], 1],
    ['A quotation appears in a textbook attributed to a statesman; the textbook cites a newspaper, which cites a memoir.', [
      ['What should the researcher do?', ['Trace it to the memoir or original', 'Cite the textbook', 'Use it freely'], 'Trace.'],
      ['Why know the audience?', ['To address them fittingly', 'To flatter', 'No reason'], 'Audience.'],
    ]],
    ['Resolved: persuasion depends on speaking, not listening.', [
      ['Why listen?', ['To answer fairly and understand', 'No need', 'Politeness only'], 'Understanding.'],
      ['What does listening improve?', ['The reply', 'Nothing', 'Volume'], 'Reply.'],
    ]],
    [['What does listening well mean?', ['Hearing the argument before answering', 'Waiting to speak', 'Agreeing'], 'Hearing.'],
     ['What does research do with sources?', ['Traces and cites them', 'Copies them', 'Ignores them'], 'Trace.']]),
  S('Seminar: defend an interpretation', [
    'To defend an interpretation is to show how the passage supports it.',
    'Evidence from the text is quoted and explained.',
    'Alternative readings are considered and answered.',
  ], 'Reading: interpretation supported by passage.',
    ['A student defends an interpretation but quotes nothing. What is missing?', [
      ['Nothing; it is convincing.', 'Evidence.', 'Convincing.'],
      ['Evidence from the passage.', 'Yes.', 'Quotes.'],
      ['A louder voice.', 'No.', 'Loud.'],
    ], 1],
    ['Passage: "He closed the ledger and looked out at the rain for a long time."', [
      ['What might the pause suggest?', ['Reflection or reluctance, supported by context', 'Nothing', 'Only rain'], 'Reading.'],
      ['How is an interpretation defended?', ['By evidence from the text', 'By assertion', 'By the author\'s name'], 'Evidence.'],
    ]],
    ['Resolved: interpretations cannot be wrong.', [
      ['Can they?', ['Yes, if unsupported or contradicted by the text', 'No', 'Always'], 'Wrong.'],
      ['What makes one better?', ['Support from the text', 'Confidence', 'Length'], 'Support.'],
    ]],
    [['What supports an interpretation?', ['Evidence from the passage', 'Opinion', 'Authority'], 'Evidence.'],
     ['What should be considered?', ['Alternative readings', 'Nothing', 'Only one'], 'Alternatives.']]),
]};

BANK['cath:science'] = { inst: 'St. Brigid Catholic College', field: 'natural philosophy and science', sessions: [
  S('Observation and measurement', [
    'Science begins with observation, made careful by measurement. Units make measurements comparable.',
    'Every measurement has uncertainty, which is recorded.',
    'Repeatable notes let others check.',
  ], 'Reading: units, uncertainty, notes.',
    ['A student records "the rod is long." What is missing?', [
      ['Nothing.', 'Measurement and units.', 'Clear.'],
      ['A measurement with units and its uncertainty.', 'Yes.', 'Numbers.'],
      ['A drawing.', 'Helpful but not sufficient.', 'Drawing.'],
    ], 1],
    ['Notebook: "Rod: 1.20 m ± 0.01 m, measured twice."', [
      ['What does ± 0.01 m show?', ['Uncertainty', 'Error', 'Length'], 'Uncertainty.'],
      ['Why use units?', ['To make measurements comparable', 'For neatness', 'No reason'], 'Units.'],
    ]],
    ['Resolved: observation is objective and needs no care.', [
      ['Why care?', ['Observers and instruments err', 'No reason', 'Tradition'], 'Error.'],
      ['What helps?', ['Measurement and repetition', 'Nothing', 'Authority'], 'Care.'],
    ]],
    [['Why record uncertainty?', ['Every measurement has limits', 'To seem precise', 'No reason'], 'Limits.'],
     ['Why keep repeatable notes?', ['So others can check', 'For marks', 'No reason'], 'Check.']]),
  S('Motion, force and life', [
    'Motion is predicted by laws and tested against measurement.',
    'Living things form systems with their environment, exchanging matter and energy.',
    'Evidence guides understanding of both.',
  ], 'Reading: prediction and test; ecosystems; evidence.',
    ['A prediction fails in experiment. A student says the law is wrong. What else might be?', [
      ['Nothing.', 'Measurement or conditions may be at fault.', 'Law.'],
      ['The measurement, the conditions, or the prediction\'s assumptions.', 'Yes.', 'Excuses.'],
      ['The instrument always.', 'Not always.', 'Instrument.'],
    ], 1],
    ['Pond study: fewer fish after reeds were cut.', [
      ['What might explain it?', ['Loss of habitat or food', 'Chance only', 'Nothing'], 'System.'],
      ['How is a prediction tested?', ['Against measurement', 'By authority', 'By vote'], 'Test.'],
    ]],
    ['Resolved: nature is a machine fully predictable.', [
      ['What limits prediction?', ['Complexity and uncertainty', 'Nothing', 'Everything'], 'Limits.'],
      ['Is prediction useful?', ['Yes', 'No', 'Only in physics'], 'Useful.'],
    ]],
    [['How is a prediction tested?', ['Against measurement', 'By authority', 'By vote'], 'Measurement.'],
     ['What is an ecosystem?', ['Living things interacting with their environment', 'A machine', 'A garden'], 'System.']]),
  S('Light, matter and laboratory method', [
    'Models describe light and matter, and have limits.',
    'Laboratory method uses controls to isolate causes.',
    'Results are recorded honestly, including those that surprise.',
  ], 'Reading: models and limits; controls; honest records.',
    ['An experiment lacks a control. The result matches expectation. Is it sound?', [
      ['Yes; it matches.', 'Without a control, other causes are not excluded.', 'Matches.'],
      ['Not fully; a control is needed to isolate the cause.', 'Yes.', 'Strict.'],
      ['No experiment is sound.', 'Some are.', 'Sceptic.'],
    ], 1],
    ['Experiment: plants grown with and without light.', [
      ['Which is the control?', ['The plants with light, as the comparison', 'None', 'Both'], 'Control.'],
      ['What is a model?', ['A description with limits', 'The thing itself', 'A guess'], 'Model.'],
    ]],
    ['Resolved: models are true or false, nothing between.', [
      ['What else?', ['Models are useful within limits', 'Nothing', 'All true'], 'Limits.'],
      ['Why use them?', ['To explain and predict', 'Decoration', 'No reason'], 'Use.'],
    ]],
    [['What does a control do?', ['Isolates the cause by comparison', 'Controls the room', 'Nothing'], 'Control.'],
     ['Do models have limits?', ['Yes', 'No', 'Only old ones'], 'Limits.']]),
  S('Science and public decisions', [
    'Public decisions draw on evidence, but involve values too.',
    'Uncertainty must be communicated honestly.',
    'Responsibility lies with those who decide and those who advise.',
  ], 'Reading: evidence, values, uncertainty.',
    ['Scientists estimate a flood risk as uncertain. Officials want a definite answer. What should the scientists do?', [
      ['Give a definite answer.', 'That misrepresents uncertainty.', 'Definite.'],
      ['Report the estimate with its uncertainty.', 'Yes.', 'Vague.'],
      ['Refuse to advise.', 'Unhelpful.', 'Refuse.'],
    ], 1],
    ['Report: river levels rising; model uncertain; town considering evacuation.', [
      ['What should be communicated?', ['The risk and its uncertainty', 'Certainty', 'Nothing'], 'Uncertainty.'],
      ['Do values enter decisions?', ['Yes', 'No', 'Only science'], 'Values.'],
    ]],
    ['Resolved: science alone decides public policy.', [
      ['What else decides?', ['Values and priorities', 'Nothing', 'Only politics'], 'Values.'],
      ['What does science provide?', ['Evidence', 'Values', 'Decisions'], 'Evidence.'],
    ]],
    [['What must be communicated with evidence?', ['Its uncertainty', 'Nothing', 'Certainty'], 'Uncertainty.'],
     ['Who is responsible for decisions?', ['Those who decide', 'Nobody', 'Only scientists'], 'Responsibility.']]),
  S('Seminar: explain the result', [
    'Explaining a result separates what was measured from what is inferred.',
    'Inference goes beyond measurement and must be justified.',
    'Clear explanation states both.',
  ], 'Reading: measured vs inferred.',
    ['A student reports "the water was impure" after seeing it cloudy. What is measured and what inferred?', [
      ['Both measured.', 'Cloudiness is measured; impurity inferred.', 'Same.'],
      ['Cloudiness measured; impurity inferred.', 'Yes.', 'Pedantic.'],
      ['Both inferred.', 'No.', 'Inferred.'],
    ], 1],
    ['Result: thermometer read 80°; student writes "the reaction released heat."', [
      ['What was measured?', ['The temperature', 'Heat released', 'Nothing'], 'Temperature.'],
      ['What is inference?', ['A conclusion drawn beyond measurement', 'A measurement', 'A guess'], 'Inference.'],
    ]],
    ['Resolved: measurement and inference are the same.', [
      ['How differ?', ['Inference goes beyond what is measured', 'They do not', 'Measurement is inference'], 'Difference.'],
      ['Why separate?', ['To judge support', 'No reason', 'Tradition'], 'Support.'],
    ]],
    [['What is measured in a cloudy-water observation?', ['Cloudiness', 'Impurity', 'Taste'], 'Cloudiness.'],
     ['What is inference?', ['Conclusion beyond measurement', 'Measurement', 'Observation'], 'Inference.']]),
  S('Stewardship and evidence', [
    'Care for the natural world rests on understanding it.',
    'Evidence shows how actions affect systems.',
    'Stewardship weighs use and preservation.',
  ], 'Reading: stewardship, evidence, balance.',
    ['A town cuts a wood for fuel. Evidence shows the stream below silting. What should be weighed?', [
      ['Only fuel.', 'Effects on the stream.', 'Fuel.'],
      ['Fuel needs and effects on the stream, and alternatives.', 'Yes.', 'Trees.'],
      ['Only the stream.', 'Needs matter too.', 'Stream.'],
    ], 1],
    ['Record: fish catch down after mill waste released.', [
      ['What does it suggest?', ['Waste may harm fish', 'Nothing', 'Fish migrate always'], 'Evidence.'],
      ['What is stewardship?', ['Responsible care for the world', 'Ownership', 'Neglect'], 'Care.'],
    ]],
    ['Resolved: nature exists only for human use.', [
      ['What does stewardship hold?', ['Care and responsibility', 'Only use', 'No use'], 'Care.'],
      ['Can use be responsible?', ['Yes', 'No', 'Always'], 'Responsible.'],
    ]],
    [['What guides stewardship?', ['Evidence of effects', 'Profit only', 'Custom only'], 'Evidence.'],
     ['What does stewardship weigh?', ['Use and preservation', 'Only use', 'Only preservation'], 'Balance.']]),
]};

// ================================================================ Military College lecture gallery (college.js subjects)
BANK['college:maps'] = { inst: 'the Military College', field: 'map reading', sessions: BANK['mc:strategy'].sessions.slice(0, 6) };
BANK['college:nav'] = { inst: 'the Military College', field: 'navigation', sessions: BANK['na:nav'].sessions.slice(0, 6) };
BANK['college:aid'] = { inst: 'the Military College', field: 'field first aid', sessions: [
  S('The first look at the wounded', [
    'The first duty to a wounded man is to see what threatens life now: bleeding, breathing, and shock. Look, listen, and act in that order.',
    'Heavy bleeding is stopped by firm pressure on the wound, and by a dressing bound on. A limb raised bleeds less.',
    'The airway must be clear; a man who cannot breathe will not live to have his wounds dressed.',
  ], 'Reading: bleeding, breathing, shock; pressure and dressings; clear airway.',
    ['A soldier is bleeding heavily from the thigh and also has a cut on the arm. A helper starts bandaging the arm because it is easier. What should come first?', [
      ['The arm, since it is quicker.', 'The heavy bleeding from the thigh threatens life first.', 'Easy.'],
      ['Firm pressure on the thigh wound.', 'Yes. Treat the greatest threat first.', 'Arm later.'],
      ['Carry him to the surgeon first.', 'Bleeding may kill before arrival.', 'Surgeon.'],
    ], 1],
    ['Casualty card: thigh wound bleeding heavily; breathing noisy; conscious.', [
      ['What is the first action?', ['Pressure on the thigh wound', 'Splint the leg', 'Give water'], 'Bleeding.'],
      ['Why check breathing?', ['A blocked airway kills quickly', 'For the record', 'No reason'], 'Airway.'],
    ]],
    ['Resolved: the wounded should be moved to the surgeon before anything is done.', [
      ['What may happen on the way?', ['Bleeding or blocked airway may kill', 'Nothing', 'Recovery'], 'Danger.'],
      ['When move?', ['After immediate threats are treated', 'At once', 'Never'], 'After.'],
    ]],
    [['How is heavy bleeding stopped?', ['Firm pressure and a dressing', 'Washing', 'Waiting'], 'Pressure.'],
     ['What is checked first?', ['Bleeding, breathing and shock', 'The name', 'The uniform'], 'Threats.']]),
  S('Dressings and bandages', [
    'A dressing covers the wound; a bandage holds the dressing. The dressing should be clean, and the bandage firm but not so tight as to stop the blood in the limb.',
    'Check the fingers or toes beyond a bandage: if they grow cold, pale or numb, loosen it.',
    'Dressings are changed only when needed, and hands are cleaned before touching a wound.',
  ], 'Reading: dressing vs bandage; tightness; cleanliness.',
    ['A bandaged hand has cold, pale fingers. The bandage looks neat. What do you do?', [
      ['Leave it; it is neat.', 'Cold pale fingers suggest the bandage is too tight.', 'Neat.'],
      ['Loosen the bandage and check again.', 'Yes.', 'Loosen.'],
      ['Tighten it more.', 'Worse.', 'Tight.'],
    ], 1],
    ['Kit: lint dressing, roller bandage, splint.', [
      ['What holds the dressing?', ['The bandage', 'The splint', 'The lint'], 'Bandage.'],
      ['What shows a bandage is too tight?', ['Cold, pale or numb fingers beyond it', 'Neatness', 'Colour of cloth'], 'Signs.'],
    ]],
    ['Resolved: a tighter bandage is always better.', [
      ['Why not?', ['It can stop circulation', 'It is uncomfortable', 'No reason'], 'Circulation.'],
      ['How tight?', ['Firm enough to hold and stop bleeding', 'As tight as possible', 'Loose'], 'Firm.'],
    ]],
    [['What is a dressing?', ['The covering placed on the wound', 'The bandage', 'A splint'], 'Dressing.'],
     ['Why clean hands before dressing?', ['To avoid infecting the wound', 'For appearance', 'No reason'], 'Infection.']]),
  S('Broken bones and splints', [
    'A broken bone is suspected from pain, swelling, deformity and loss of use. Treat it gently.',
    'A splint keeps the broken limb still. Pad it, and tie it above and below the break, not over it.',
    'Check circulation beyond the splint.',
  ], 'Reading: signs of fracture; splinting; circulation.',
    ['A cadet ties a splint tightly right over the suspected break. What is wrong?', [
      ['Nothing.', 'Ties go above and below the break.', 'Tight.'],
      ['The ties should be above and below the break, and the splint padded.', 'Yes.', 'Position.'],
      ['Splints are unnecessary.', 'They help.', 'No splint.'],
    ], 1],
    ['Casualty: forearm bent oddly, swollen, cannot grip.', [
      ['What injury is suspected from the bent and swollen forearm?', ['A fracture', 'A bruise only', 'Shock only'], 'Fracture.'],
      ['Where are splint ties placed?', ['Above and below the break', 'Over the break', 'Anywhere'], 'Placement.'],
    ]],
    ['Resolved: a broken limb should be straightened by force.', [
      ['Why not?', ['Force can worsen injury', 'It hurts', 'No reason'], 'Harm.'],
      ['What instead?', ['Gentle handling and splinting as found', 'Force', 'Nothing'], 'Gentle.'],
    ]],
    [['What does a splint do?', ['Keeps the broken limb still', 'Heals the bone', 'Stops bleeding'], 'Still.'],
     ['What suggests a fracture?', ['Pain, swelling, deformity, loss of use', 'Hunger', 'Fever only'], 'Signs.']]),
  S('Shock, burns and cold', [
    'Shock follows blood loss and injury: pale, cold, clammy skin, quick weak pulse. Lay the man down, keep him warm, and reassure him.',
    'Burns are cooled with clean water and covered with a clean dressing. Do not tear away cloth stuck to the burn.',
    'Cold injures too: frostbite is warmed gently, not rubbed.',
  ], 'Reading: signs of shock; burns cooled and covered; frostbite.',
    ['A burned man has cloth stuck to the burn. A helper pulls it away. What should be done?', [
      ['Pull it away.', 'Tearing stuck cloth damages the burn.', 'Clean.'],
      ['Leave it, cool the burn with clean water, and cover loosely.', 'Yes.', 'Leave.'],
      ['Rub butter on it.', 'Not advised.', 'Butter.'],
    ], 1],
    ['Casualty: pale, cold clammy skin, quick weak pulse after bleeding.', [
      ['What condition is suspected from the pale, cold, clammy skin?', ['Shock', 'Fever', 'Frostbite'], 'Shock.'],
      ['How is shock treated?', ['Lay down, keep warm, reassure', 'Give spirits', 'Make him walk'], 'Treatment.'],
    ]],
    ['Resolved: shock means only fright.', [
      ['What is shock medically?', ['A dangerous failure of circulation', 'Fright', 'Tiredness'], 'Circulation.'],
      ['Why does the word confuse?', ['Common use differs', 'It does not', 'No reason'], 'Usage.'],
    ]],
    [['What are signs of shock?', ['Pale, cold clammy skin and quick weak pulse', 'Red face', 'Hunger'], 'Signs.'],
     ['How is a burn first treated?', ['Cool with clean water and cover', 'Rub', 'Leave open'], 'Cool.']]),
  S('Carrying the wounded', [
    'The wounded are carried by stretcher where possible. A stretcher is lifted together, on command.',
    'Bearers keep the stretcher level and step carefully.',
    'Improvised stretchers use coats and poles.',
  ], 'Reading: stretcher drill; level carrying; improvisation.',
    ['Two bearers lift a stretcher at different moments, and it tilts. What should they do?', [
      ['Lift faster.', 'Lift together on command.', 'Fast.'],
      ['Lift together on command and keep it level.', 'Yes.', 'Together.'],
      ['Drag it.', 'Harmful.', 'Drag.'],
    ], 1],
    ['Field: no stretcher; two coats and two poles available.', [
      ['What can be made?', ['An improvised stretcher', 'Nothing', 'A splint only'], 'Improvised.'],
      ['How is a stretcher lifted?', ['Together, on command', 'Separately', 'Quickly'], 'Together.'],
    ]],
    ['Resolved: speed matters most in carrying wounded.', [
      ['What matters too?', ['Gentleness and steadiness', 'Nothing', 'Only speed'], 'Care.'],
      ['When is speed needed?', ['Under fire', 'Always', 'Never'], 'Fire.'],
    ]],
    [['How should a stretcher be carried?', ['Level and carefully', 'Tilted', 'Fast'], 'Level.'],
     ['What can make an improvised stretcher?', ['Coats and poles', 'Ropes only', 'Stones'], 'Improvised.']]),
  S('The aid post', [
    'The aid post receives the wounded, sorts them by urgency, and treats and sends on.',
    'Sorting puts those who will die without immediate care first, then others.',
    'Records are kept of each casualty.',
  ], 'Reading: sorting by urgency; treatment; records.',
    ['At the aid post a man with a minor cut arrives shouting, while a quiet man bleeds heavily. Who is treated first?', [
      ['The shouting man.', 'Noise is not urgency.', 'Loud.'],
      ['The man bleeding heavily.', 'Yes. Urgency.', 'Quiet.'],
      ['Whoever came first.', 'Order of arrival is not urgency.', 'Order.'],
    ], 1],
    ['Aid post list: A heavy bleeding; B broken arm; C minor cut.', [
      ['Who is first?', ['A', 'B', 'C'], 'Urgency.'],
      ['Why keep records?', ['To track each casualty', 'For neatness', 'No reason'], 'Records.'],
    ]],
    ['Resolved: casualties should be treated in order of arrival.', [
      ['Why not?', ['Urgency differs', 'It is slow', 'No reason'], 'Urgency.'],
      ['When does arrival order work?', ['When urgency is equal', 'Always', 'Never'], 'Equal.'],
    ]],
    [['How are wounded sorted?', ['By urgency', 'By rank', 'By arrival'], 'Urgency.'],
     ['What does an aid post do?', ['Receives, treats and sends on the wounded', 'Fights', 'Cooks'], 'Aid.']]),
]};
BANK['college:supply'] = { inst: 'the Military College', field: 'supply and movement', sessions: [
  S('Feeding an army', [
    'An army eats every day. Rations are reckoned per man, and the wagons and magazines planned from the numbers.',
    'Supply follows routes: roads, rivers, railways. An army that outruns its supply stops.',
    'Foraging helps but cannot sustain a large force long.',
  ], 'Reading: rations and numbers; routes; limits of foraging.',
    ['A commander plans a march of ten days through poor country with wagons for six days. What should he do?', [
      ['March; forage will supply the rest.', 'Foraging cannot sustain a large force in poor country.', 'Forage.'],
      ['Arrange magazines or convoys along the route, or change the plan.', 'Yes.', 'Plan.'],
      ['Halve the rations.', 'Weakens the men.', 'Half.'],
    ], 1],
    ['Return: 4,000 men; ration 2 lb bread a day; wagons carry 8,000 lb each.', [
      ['How much bread a day?', ['8,000 lb', '4,000 lb', '2,000 lb'], 'Multiply.'],
      ['How many wagon loads a day?', ['One', 'Two', 'Four'], 'One.'],
    ]],
    ['Resolved: supply is a matter for quartermasters, not commanders.', [
      ['Why commanders?', ['Supply limits operations', 'It does not', 'Tradition'], 'Limits.'],
      ['What is the quartermaster\'s part?', ['Executing supply', 'Commanding', 'Nothing'], 'Execute.'],
    ]],
    [['What limits an army\'s advance?', ['Its supply', 'Its flags', 'Its music'], 'Supply.'],
     ['How are rations reckoned?', ['Per man per day', 'Per wagon', 'Per battle'], 'Per man.']]),
  S('Magazines and convoys', [
    'A magazine stores supplies forward. Convoys carry them from magazine to army.',
    'Convoys need escorts and good roads.',
    'Loss of a magazine can halt a campaign.',
  ], 'Reading: magazines, convoys, escorts.',
    ['A convoy must pass through country where raiders operate. The escort is small. What do you advise?', [
      ['Send it; speed protects.', 'Raiders may take it.', 'Speed.'],
      ['Strengthen the escort or choose a safer route.', 'Yes.', 'Escort.'],
      ['Cancel supply.', 'Army needs it.', 'Cancel.'],
    ], 1],
    ['Plan: magazine at river port; convoy every three days; road muddy.', [
      ['What threatens the convoy?', ['Mud slowing it and raiders', 'Nothing', 'The magazine'], 'Threats.'],
      ['What is a magazine?', ['A forward store of supplies', 'A gun', 'A book'], 'Store.'],
    ]],
    ['Resolved: magazines tie an army to one place and should be avoided.', [
      ['What do they provide?', ['Reliable supply', 'Nothing', 'Delay'], 'Supply.'],
      ['What is the cost?', ['Dependence and need to guard', 'None', 'Money only'], 'Cost.'],
    ]],
    [['What is a magazine?', ['A store of supplies', 'A weapon', 'A journal'], 'Store.'],
     ['Why escort convoys?', ['To protect them from raiders', 'For ceremony', 'No reason'], 'Protect.']]),
  S('Roads, rivers and movement', [
    'Movement depends on roads and rivers. Mud, floods and broken bridges slow columns.',
    'March tables set times and order of march.',
    'Reconnaissance of routes precedes movement.',
  ], 'Reading: routes; march tables; reconnaissance.',
    ['A column is ordered to march by a road reported flooded. No other route has been checked. What do you do?', [
      ['March anyway.', 'Flood may stop it.', 'Orders.'],
      ['Check the route and alternatives before moving.', 'Yes.', 'Check.'],
      ['Wait indefinitely.', 'Delay.', 'Wait.'],
    ], 1],
    ['March table: column A starts 5 a.m.; column B 6 a.m.; bridge single file.', [
      ['Why stagger starts?', ['To avoid crowding at the bridge', 'Tradition', 'No reason'], 'Bridge.'],
      ['What slows columns?', ['Mud, floods, broken bridges', 'Sunshine', 'Music'], 'Obstacles.'],
    ]],
    ['Resolved: the shortest route is always the best.', [
      ['When not?', ['When it is poor or dangerous', 'Never', 'Always'], 'Condition.'],
      ['What makes a route good?', ['Condition, safety, supply', 'Length only', 'Scenery'], 'Quality.'],
    ]],
    [['What does a march table set?', ['Times and order of march', 'Rations', 'Ranks'], 'Table.'],
     ['What precedes movement?', ['Reconnaissance of routes', 'Parade', 'Nothing'], 'Recon.']]),
  S('Ammunition and ordnance', [
    'Ammunition is counted and issued by rounds. Expenditure in battle is heavy.',
    'Reserves are kept and moved forward.',
    'Powder is kept dry.',
  ], 'Reading: rounds, reserves, dry powder.',
    ['Before battle the reserve ammunition is left far behind to keep wagons safe. What is the risk?', [
      ['None.', 'It may not arrive when needed.', 'Safe.'],
      ['It may be too far to resupply in time.', 'Yes.', 'Far.'],
      ['It may explode.', 'If kept properly, less.', 'Explode.'],
    ], 1],
    ['Return: 20 guns; 100 rounds each; reserve 1,000 rounds.', [
      ['How many rounds in total with guns?', ['2,000', '1,000', '120'], 'Multiply.'],
      ['Why keep powder dry?', ['Damp powder fails', 'For neatness', 'No reason'], 'Dry.'],
    ]],
    ['Resolved: more ammunition is always better.', [
      ['What limits it?', ['Transport', 'Nothing', 'Cost only'], 'Transport.'],
      ['What matters?', ['Enough, in the right place', 'More', 'Less'], 'Placement.'],
    ]],
    [['Why keep powder dry?', ['Damp powder fails to fire', 'It is heavy', 'No reason'], 'Dry.'],
     ['Where should reserve ammunition be?', ['Near enough to resupply in time', 'Far behind', 'At home'], 'Near.']]),
  S('Quarters and camps', [
    'Camps need water, drainage, fuel and order.',
    'Poor sanitation breeds sickness that kills more than battle.',
    'Camp layout separates latrines from water and kitchens.',
  ], 'Reading: water, drainage, sanitation.',
    ['A camp is pitched beside a stream, with latrines upstream of the water point. What is wrong?', [
      ['Nothing.', 'Upstream latrines foul the drinking water.', 'Convenient.'],
      ['Latrines should be downstream and away from water.', 'Yes.', 'Downstream.'],
      ['Move the camp.', 'May not be needed.', 'Move.'],
    ], 1],
    ['Camp plan: water point; kitchens; latrines; horse lines.', [
      ['Where should latrines be?', ['Downstream and away from kitchens and water', 'Upstream', 'Beside kitchens'], 'Placement.'],
      ['What kills more than battle often?', ['Sickness', 'Cold only', 'Nothing'], 'Sickness.'],
    ]],
    ['Resolved: camp hygiene is a minor matter.', [
      ['Why major?', ['Disease kills many', 'It is not', 'Comfort'], 'Disease.'],
      ['What prevents it?', ['Sanitation', 'Luck', 'Nothing'], 'Sanitation.'],
    ]],
    [['Why separate latrines from water?', ['To prevent disease', 'For privacy', 'No reason'], 'Disease.'],
     ['What does a camp need?', ['Water, drainage, fuel and order', 'Only tents', 'Only fires'], 'Needs.']]),
  S('The supply reckoning', [
    'The supply officer reckons men, days, distances and loads.',
    'A reckoning shows whether a plan can be sustained.',
    'Errors in reckoning cost campaigns.',
  ], 'Reading: reckoning men, days, loads.',
    ['A plan needs 30 wagon loads; 25 wagons are available, each making one trip. What follows?', [
      ['The plan works.', 'Short by five.', 'Works.'],
      ['Find more wagons, reduce loads, or change the plan.', 'Yes.', 'Adjust.'],
      ['Ignore it.', 'No.', 'Ignore.'],
    ], 1],
    ['Reckoning: 2,000 men, 5 days, 3 lb supplies per man per day; wagon holds 3,000 lb.', [
      ['Total supplies?', ['30,000 lb', '10,000 lb', '6,000 lb'], 'Multiply.'],
      ['Wagons needed?', ['10', '5', '30'], 'Divide.'],
    ]],
    ['Resolved: supply reckoning is mere arithmetic.', [
      ['Why more?', ['It decides whether plans succeed', 'It is not', 'Only arithmetic'], 'Decision.'],
      ['What does it require?', ['Accurate figures and judgment', 'Nothing', 'Luck'], 'Accuracy.'],
    ]],
    [['What does a supply reckoning show?', ['Whether a plan can be sustained', 'The weather', 'Ranks'], 'Sustain.'],
     ['What do errors in reckoning cost?', ['Campaigns', 'Nothing', 'Paper'], 'Cost.']]),
]};
BANK['college:orders'] = { inst: 'the Military College', field: 'orders and command', sessions: [
  S('Writing an order', [
    'An order says who does what, where, when and why. It is clear, brief and complete.',
    'The situation, the mission, the tasks of each part, supply, and signals and command are set out in order.',
    'An order that can be misunderstood will be.',
  ], 'Reading: clarity; order format; completeness.',
    ['An order reads: "Advance when ready and support the others." What is wrong?', [
      ['Nothing.', 'It does not say where, when, or whom to support.', 'Short.'],
      ['It is vague: no place, time, or named unit.', 'Yes.', 'Vague.'],
      ['It is too long.', 'It is short.', 'Long.'],
    ], 1],
    ['Draft: "B Company will seize the bridge at the mill by 0600 to allow the regiment to cross."', [
      ['Does it say who, what, where, when and why?', ['Yes', 'No', 'Only who'], 'Complete.'],
      ['What makes an order good?', ['Clear, brief and complete', 'Long', 'Loud'], 'Qualities.'],
    ]],
    ['Resolved: orders should leave much to discretion.', [
      ['When is discretion good?', ['Within a clear mission', 'Always', 'Never'], 'Mission.'],
      ['What is the danger?', ['Confusion', 'None', 'Rigidity'], 'Confusion.'],
    ]],
    [['What should an order state?', ['Who, what, where, when and why', 'Only who', 'Only why'], 'Five.'],
     ['What happens to an order that can be misunderstood?', ['It will be', 'Nothing', 'It is ignored'], 'Misunderstood.']]),
  S('The chain of command', [
    'Orders pass down the chain, and reports pass up.',
    'Each level commands its own subordinates.',
    'Skipping levels confuses responsibility.',
  ], 'Reading: chain; responsibility.',
    ['A general gives orders directly to a lieutenant, bypassing his captain. What is the risk?', [
      ['None.', 'The captain may not know and responsibility blurs.', 'Direct.'],
      ['The captain is bypassed and responsibility confused.', 'Yes.', 'Bypass.'],
      ['The lieutenant is promoted.', 'No.', 'Promotion.'],
    ], 1],
    ['Chain: general, colonel, captain, lieutenant.', [
      ['Who commands the lieutenant directly?', ['The captain', 'The general', 'The colonel'], 'Captain.'],
      ['Which way do reports pass?', ['Up', 'Down', 'Sideways'], 'Up.'],
    ]],
    ['Resolved: the chain of command slows action.', [
      ['What does it provide?', ['Order and responsibility', 'Only delay', 'Nothing'], 'Order.'],
      ['Can it be adapted?', ['Yes, with care', 'No', 'Always bypass'], 'Adapt.'],
    ]],
    [['Which way do orders pass?', ['Down the chain', 'Up', 'Sideways'], 'Down.'],
     ['What does skipping levels cause?', ['Confusion of responsibility', 'Speed always', 'Nothing'], 'Confusion.']]),
  S('Command in battle', [
    'The commander places himself where he can see and be reached.',
    'He keeps a reserve and decides when to commit it.',
    'He communicates intent so subordinates can act when orders cannot reach them.',
  ], 'Reading: position; reserve; intent.',
    ['A commander rides to the front line to fight with his men, and his staff cannot find him. What is lost?', [
      ['Nothing; courage inspires.', 'Control of the battle.', 'Courage.'],
      ['Control and communication.', 'Yes.', 'Control.'],
      ['Time.', 'Minor.', 'Time.'],
    ], 1],
    ['Battle: reserve held; enemy flank exposed.', [
      ['When commit the reserve?', ['When it can decide, such as against the exposed flank', 'At once', 'Never'], 'Decision.'],
      ['Why communicate intent?', ['So subordinates can act when orders cannot reach', 'For morale', 'No reason'], 'Intent.'],
    ]],
    ['Resolved: a commander should lead from the front always.', [
      ['What is the cost?', ['Loss of control', 'None', 'Courage'], 'Control.'],
      ['When go forward?', ['To see or rally, briefly', 'Always', 'Never'], 'Briefly.'],
    ]],
    [['Where should a commander be?', ['Where he can see and be reached', 'At the rear always', 'In front always'], 'Position.'],
     ['Why keep a reserve?', ['To commit at the decisive moment', 'To guard baggage', 'No reason'], 'Reserve.']]),
  S('Reports and messages', [
    'A report is accurate, timely and clear.',
    'Messages state time, place and sender.',
    'Acknowledgement confirms receipt.',
  ], 'Reading: accuracy; time and place; acknowledgement.',
    ['A message arrives without time or sender. What is its value?', [
      ['Full.', 'Unknown time and source reduce value.', 'Full.'],
      ['Limited; time and sender are needed to judge it.', 'Yes.', 'Limited.'],
      ['None.', 'Some.', 'None.'],
    ], 1],
    ['Message: "From Captain R, 1430: enemy cavalry at the ford, about 200."', [
      ['What makes it useful?', ['Sender, time, place, strength', 'Its length', 'Its paper'], 'Details.'],
      ['What confirms receipt?', ['Acknowledgement', 'Silence', 'Reply later'], 'Ack.'],
    ]],
    ['Resolved: speed matters more than accuracy in reports.', [
      ['What does speed without accuracy cost?', ['Wrong decisions', 'Nothing', 'Time'], 'Errors.'],
      ['What is best?', ['Both', 'Speed', 'Accuracy alone'], 'Both.'],
    ]],
    [['What should a message state?', ['Time, place and sender', 'Only content', 'Nothing'], 'Details.'],
     ['What confirms receipt?', ['Acknowledgement', 'Silence', 'A flag'], 'Ack.']]),
  S('Discipline and morale', [
    'Discipline makes orders effective; morale makes men willing.',
    'Fairness, care and example build both.',
    'Punishment without justice harms morale.',
  ], 'Reading: discipline, morale, fairness.',
    ['A captain punishes a whole company for one man\'s fault. What is the effect?', [
      ['Discipline improves.', 'Injustice harms morale.', 'Strict.'],
      ['Morale suffers from perceived injustice.', 'Yes.', 'Unfair.'],
      ['Nothing.', 'Something.', 'None.'],
    ], 1],
    ['Company: tired, poorly fed, but trusts its captain.', [
      ['What sustains it?', ['Trust and morale', 'Punishment', 'Nothing'], 'Trust.'],
      ['What builds morale?', ['Fairness, care and example', 'Fear', 'Nothing'], 'Fairness.'],
    ]],
    ['Resolved: fear is the best discipline.', [
      ['What does fear produce?', ['Obedience without willingness', 'Morale', 'Trust'], 'Fear.'],
      ['What is better?', ['Respect and example', 'Fear', 'Nothing'], 'Respect.'],
    ]],
    [['What makes men willing?', ['Morale', 'Fear', 'Pay only'], 'Morale.'],
     ['What harms morale?', ['Injustice', 'Fairness', 'Care'], 'Injustice.']]),
  S('Responsibility of command', [
    'The commander is responsible for what his command does.',
    'He may delegate tasks but not responsibility.',
    'He answers for failures and credits success to his men.',
  ], 'Reading: responsibility; delegation.',
    ['A commander blames a subordinate for a failure caused by his own unclear orders. Is that just?', [
      ['Yes; the subordinate failed.', 'The orders were unclear.', 'Blame.'],
      ['No; responsibility for the orders lies with the commander.', 'Yes.', 'Just.'],
      ['Blame both equally.', 'Perhaps, but the cause matters.', 'Both.'],
    ], 1],
    ['Case: orders unclear; attack fails.', [
      ['Who bears responsibility for unclear orders?', ['The commander who issued them', 'The enemy', 'Nobody'], 'Commander.'],
      ['Can responsibility be delegated?', ['No; tasks can', 'Yes', 'Sometimes'], 'No.'],
    ]],
    ['Resolved: success belongs to the commander, failure to subordinates.', [
      ['What is just?', ['The reverse tendency: credit men, accept blame', 'That', 'Neither'], 'Justice.'],
      ['Why?', ['Responsibility', 'Modesty', 'No reason'], 'Responsibility.'],
    ]],
    [['Who is responsible for a command\'s actions?', ['Its commander', 'Nobody', 'The enemy'], 'Commander.'],
     ['What can be delegated?', ['Tasks, not responsibility', 'Responsibility', 'Nothing'], 'Tasks.']]),
]};

// ================================================================ the Common School (schools.js subjects)
BANK['school:letters'] = { inst: "the Common School", field: "reading and writing", sessions: [
  S("What a sentence needs", ["A sentence says one whole thing. It needs someone or something it is about, and something said about it.", "It begins with a capital letter and ends with a full stop, a question mark or an exclamation mark.", "A sentence that stops before it is whole is a fragment: \"Down by the river.\" Who? Doing what? Ask, and finish it."], "Reading: subject and verb; capitals and end marks; fragments.",
    ["Tom writes: \"Because the rain came down.\" Is it a sentence?", [["Yes, it has words and a full stop.", "Words and a full stop are not enough; nothing is said to follow from the \"because\".", "It ends properly."], ["No; it gives a reason but not what happened, so it is a fragment.", "Yes. Finish it: \"Because the rain came down, we stayed indoors.\"", "It sounds fine."], ["Yes, if it is long enough.", "Length does not make a sentence whole.", "It is short."]], 1],
    ["Slate: (1) the dog barked (2) Under the old bridge. (3) Where is my hat", [["Which is a fragment?", ["(2)", "(1)", "(3)"], "It names a place but says nothing about it."], ["How should (3) end?", ["With a question mark", "With a full stop", "With nothing"], "It asks something."]]],
    ["Resolved: any group of words ending in a full stop is a sentence.", [["What else is needed?", ["A whole thought: who or what, and what about it", "More words", "A capital only"], "Wholeness."], ["Give a fragment.", ["\"After school.\"", "\"We went home.\"", "\"Birds sing.\""], "A fragment."]]],
    [["What must a sentence have?", ["Someone or something and something said about it", "At least ten words", "A comma"], "A whole thought."], ["How does a question end?", ["With a question mark", "With a full stop", "With a comma"], "A question mark."]]),
  S("Its and it’s", ["\"It’s\" is short for \"it is\" or \"it has\". The apostrophe stands for the missing letters.", "\"Its\" shows belonging: the dog wagged its tail. It takes no apostrophe.", "Test it: if you can say \"it is\" in its place, write \"it’s\"; if not, and it shows belonging, write \"its\"."], "Reading: it’s = it is / it has; its = belonging.",
    ["A pupil writes \"The cat licked it’s paw.\" How do you help without simply giving the answer?", [["Rub it out and write the right one.", "Giving the answer teaches less than teaching the test.", "It is quick."], ["Ask: can you say \"it is paw\"? If not, which spelling shows belonging?", "Yes. The test teaches the pupil to decide alone next time.", "It is slower."], ["Say spelling does not matter.", "Spelling matters for clear writing.", "It is kind."]], 1],
    ["Slate: \"(It’s / Its) raining. The bird left (it’s / its) nest.\"", [["Which fits the first gap?", ["It’s", "Its", "Its’"], "It is raining."], ["Which fits the second gap?", ["its", "it’s", "its’"], "The nest belonging to the bird."]]],
    ["Resolved: an apostrophe always shows belonging.", [["When does an apostrophe show missing letters?", ["In contractions such as it’s", "Never", "Always"], "Contractions."], ["Does \"its\" take an apostrophe to show belonging?", ["No", "Yes", "Sometimes"], "It does not."]]],
    [["What does \"it’s\" mean?", ["It is or it has", "Belonging to it", "Itself"], "It is a contraction."], ["Which spelling shows belonging?", ["its", "it’s", "its’"], "Its."]]),
  S("There, their and they’re", ["\"There\" points to a place: put it there. It also begins \"there is\".", "\"Their\" shows belonging to them: their coats. \"They’re\" is short for \"they are\".", "The three sound alike, so the spelling is what tells the reader which meaning is meant."], "Reading: there = place; their = belonging; they’re = they are.",
    ["A pupil says the three words sound the same, so spelling them differently is pointless. What do you say?", [["Agree; readers will guess.", "Readers rely on spelling to tell the meanings apart.", "They sound the same."], ["The sound is the same, but the spelling tells the reader which meaning is meant.", "Yes. Spelling carries meaning.", "That is fussy."], ["Say one spelling should be used for all three.", "That would confuse the meanings.", "It would be simpler."]], 1],
    ["Slate: \"(There / Their / They’re) coming to (there / their / they’re) house over (there / their / they’re).\"", [["Which fits the first gap?", ["They’re", "Their", "There"], "They are coming."], ["Which fits the last gap?", ["there", "their", "they’re"], "Over there: a place."]]],
    ["Resolved: words that sound alike should be spelled alike.", [["What would be lost?", ["The spelling’s clue to the meaning", "Nothing", "The sound"], "Meaning."], ["Which means \"they are\"?", ["they’re", "their", "there"], "They’re."]]],
    [["What does \"their\" show?", ["Belonging to them", "A place", "They are"], "Belonging."], ["What does \"there\" often point to?", ["A place", "Belonging", "They are"], "A place."]]),
  S("A letter to your member", ["A letter to your member of Congress is polite, clear and short. It says who you are, what you ask, and why.", "Give the facts: the street, the bridge, the date. A reason is stronger than a complaint.", "End with thanks and your name and address, so that a reply can find you."], "Reading: who, what, why; facts; name and address.",
    ["One letter says \"Fix the road, it is awful!\" Another says \"The bridge on Mill Road has lost two planks; carts cannot cross safely.\" Which is the better letter, and why?", [["The first; it is strong.", "Strength without facts gives the member nothing to act on.", "It is strong."], ["The second; it gives the place, the problem and the danger.", "Yes. Facts let the member act.", "It is too polite."], ["Neither; letters change nothing.", "Letters tell representatives what their districts need.", "Nobody reads them."]], 1],
    ["Draft: \"Dear Sir, the pump on Church Street has been dry since May. Please ask the council to mend it. Yours, ___\"", [["What is missing at the end?", ["The writer’s name and address", "A complaint", "A drawing"], "A reply needs an address."], ["What does the letter give?", ["The place, the problem and a request", "Only anger", "Nothing"], "Facts and a request."]]],
    ["Resolved: an angry letter is more effective than a clear one.", [["What makes a letter effective?", ["Clear facts and a clear request", "Anger", "Length"], "Clarity."], ["Can feeling be included?", ["Yes, together with the facts", "Never", "Only feeling"], "Both."]]],
    [["What should a letter to a member include?", ["Who you are, what you ask and why", "Only your name", "A joke"], "Its contents."], ["Why give your address?", ["So that a reply can find you", "For decoration", "No reason"], "The reply."]]),
  S("Paragraphs and joining words", ["A paragraph is a group of sentences about one idea. When the idea changes, a new paragraph begins.", "Joining words tie sentences together: and, but, because, so, then.", "\"Because\" gives a reason; \"but\" shows a contrast; \"so\" shows a result."], "Reading: one idea to a paragraph; joining words and what they show.",
    ["A pupil writes one long paragraph about her farm, her uncle’s boat and the town fair. What would help most?", [["Add more joining words.", "The ideas are different; joining words will not group them.", "Join them."], ["Begin a new paragraph for each new idea.", "Yes. Each paragraph holds one idea.", "It breaks it up."], ["Cut out two of the ideas.", "That is not necessary.", "Shorter."]], 1],
    ["Slate: \"We wanted to swim, ___ the river was too cold.\" \"He ran ___ he was late.\"", [["Which word fits the first gap?", ["but", "because", "so"], "A contrast."], ["Which word fits the second gap?", ["because", "but", "and"], "A reason."]]],
    ["Resolved: joining words are only decoration.", [["What do they do?", ["Show how ideas are related", "Decorate", "Nothing"], "Relation."], ["Which joining word shows a result?", ["so", "but", "because"], "So."]]],
    [["When does a new paragraph begin?", ["When the idea changes", "At every line", "Never"], "A new idea."], ["Which joining word gives a reason?", ["because", "but", "or"], "Because."]]),
  S("Reading aloud and telling the story back", ["When we read aloud, we mind the stops: pause at a comma, stop at a full stop, and lift the voice at a question.", "To tell a story back, give it in order: first, then, next, and at last.", "Say what happened and why it happened, in your own words."], "Reading: punctuation guides the voice; retelling in order.",
    ["A pupil reads straight through every comma without pausing. Does it matter?", [["No; the words are right.", "The pauses carry part of the meaning.", "The words are right."], ["Yes; the pauses help listeners follow the meaning.", "Yes. Punctuation guides the voice.", "That is fussy."], ["Only when reading in church.", "It matters wherever people listen.", "Church."]], 1],
    ["Story: a girl loses a lamb; she searches the meadow; she finds it by the brook; she carries it home.", [["What happened second?", ["She searches the meadow", "She carries it home", "She loses a lamb"], "The order of the story."], ["What does a question mark tell the voice to do?", ["Lift at the end", "Stop flat", "Nothing"], "A question lifts."]]],
    ["Resolved: reading well means reading fast.", [["What matters more than speed?", ["Clarity and expression", "Speed", "Loudness"], "Clarity."], ["When is speed all right?", ["When the meaning stays clear", "Always", "Never"], "Clarity first."]]],
    [["What tells a reader to pause?", ["A comma", "A capital letter", "A space"], "A comma."], ["How should you retell a story?", ["In order, in your own words", "Backwards", "Only word for word"], "In order."]]),
]};
BANK['school:sums'] = { inst: "the Common School", field: "arithmetic", sessions: [
  S("Fractions", ["A fraction is a part of a whole. In three quarters, the bottom number says the whole is cut into four parts, and the top says we take three.", "To add fractions with the same bottom number, add the tops: one quarter and two quarters make three quarters.", "To compare fractions, make the bottoms the same: one half is two quarters."], "Reading: numerator and denominator; adding like fractions; common denominators.",
    ["A pupil says one third is bigger than one half, because three is bigger than two. How do you show otherwise?", [["Tell the pupil it is wrong.", "Showing is better than telling.", "It is quick."], ["Cut two equal cakes, one into halves and one into thirds, and compare the pieces.", "Yes. The thirds are smaller pieces.", "It takes time."], ["Say that fractions are simply hard.", "That does not help.", "It is honest."]], 1],
    ["Slate: work out 1/4 + 2/4; compare 1/2 and 2/5.", [["What is 1/4 + 2/4?", ["3/4", "3/8", "2/4"], "Add the tops."], ["Which is larger, 1/2 or 2/5?", ["1/2", "2/5", "They are equal"], "One half is 5/10 and 2/5 is 4/10."]]],
    ["Resolved: the fraction with the bigger numbers is always the bigger fraction.", [["What is a counterexample?", ["1/2 is bigger than 1/3", "There is none", "2/4 and 1/2"], "A counterexample."], ["What does the bottom number tell?", ["How many parts the whole is cut into", "How many parts we take", "Nothing"], "The denominator."]]],
    [["In 3/4, what does the 4 tell?", ["The whole is cut into four parts", "We take four parts", "Nothing"], "The denominator."], ["What is 1/4 + 2/4?", ["3/4", "3/8", "1/2"], "Add the tops."]]),
  S("Per cents", ["A per cent is a part out of a hundred. Fifty per cent is fifty out of a hundred, which is one half.", "Ten per cent of a number is one tenth of it. To find ten per cent of 80, divide by ten: 8.", "Per cents are used for prices, interest and shares."], "Reading: out of a hundred; ten per cent; uses.",
    ["A shop offers \"50 per cent off\", and a pupil thinks the price is cut in half twice. What is the mistake?", [["There is none.", "Fifty per cent off means half off, once.", "Twice."], ["Fifty per cent is one half, so the price is halved once.", "Yes.", "Once."], ["It means the goods are free.", "No.", "Free."]], 1],
    ["Slate: find 10% of 250; write 25% as a fraction.", [["What is 10% of 250?", ["25", "10", "250"], "Divide by ten."], ["What fraction is 25%?", ["One quarter", "One half", "One fifth"], "A quarter."]]],
    ["Resolved: per cents are only used in shops.", [["Where else are they used?", ["Interest, shares and counting people", "Nowhere else", "Only in shops"], "Many uses."], ["What is 100%?", ["The whole", "Half", "Nothing"], "The whole."]]],
    [["What does \"per cent\" mean?", ["Out of a hundred", "Out of ten", "A hundred times"], "A hundred."], ["What is 50% as a fraction?", ["One half", "One quarter", "One fifth"], "A half."]]),
  S("Interest", ["Interest is payment for the use of money. Borrow 100 guilders at 5 per cent a year, and you pay 5 guilders of interest in a year.", "Savings earn interest too: the bank pays you for the use of your deposit.", "Over several years, interest adds up."], "Reading: interest as payment; borrowing and saving; interest over years.",
    ["A farmer borrows 200 guilders at 6 per cent a year and says he will owe only 200 guilders next year. What has he left out?", [["Nothing.", "He has left out the interest.", "Nothing."], ["The interest: 12 guilders for the year.", "Yes. Six per cent of 200 is 12.", "Interest."], ["The sum borrowed.", "He named it.", "The principal."]], 1],
    ["Ledger: a loan of 300 guilders at 4 per cent a year, for 2 years, simple interest.", [["What is the interest for one year?", ["12 guilders", "4 guilders", "30 guilders"], "4% of 300."], ["What is the interest for two years?", ["24 guilders", "12 guilders", "48 guilders"], "Twice the yearly interest."]]],
    ["Resolved: charging interest is unfair in every case.", [["When is interest fair?", ["As a reasonable payment for the use of money", "Never", "Always"], "Fairness."], ["When is it unfair?", ["When the rate is excessive", "Never", "Always"], "Excess."]]],
    [["What is interest?", ["Payment for the use of money", "A tax on bread", "A gift"], "Payment."], ["What is 5% of 100 guilders?", ["5 guilders", "50 guilders", "15 guilders"], "Five."]]),
  S("The average", ["The average shares a total out equally. Add the numbers together and divide by how many there are.", "The average need not be any of the numbers themselves.", "An average can hide differences: two classes with the same average may be very different."], "Reading: sum divided by count; averages and spread.",
    ["Two pupils both average 7 in spelling. One always scores 7; the other scores 4 and then 10. Are they the same?", [["Yes; the average is the same.", "The spread of their marks is different.", "The same."], ["No; the average hides the difference in how spread out their marks are.", "Yes.", "Different."], ["The second pupil is better.", "Not necessarily.", "The second."]], 1],
    ["Slate: marks of 6, 8 and 10.", [["What is the average?", ["8", "6", "24"], "24 divided by 3."], ["Must the average be one of the numbers?", ["No", "Yes", "Always"], "It need not be."]]],
    ["Resolved: the average tells everything about a set of numbers.", [["What does it hide?", ["How spread out the numbers are", "Nothing", "The total"], "Spread."], ["How is an average found?", ["Add the numbers and divide by how many there are", "Take the largest", "Always take the middle"], "The method."]]],
    [["How is an average found?", ["Add the numbers and divide by the count", "Multiply them", "Subtract them"], "The method."], ["What can an average hide?", ["How spread out the numbers are", "The total", "Nothing"], "Spread."]]),
  S("Weights and measures", ["Trade needs agreed measures: pounds and ounces, pints and gallons, feet and yards.", "A pound is sixteen ounces; a yard is three feet; a gallon is eight pints.", "A false weight cheats the buyer, so the market officers check the scales."], "Reading: units and conversions; fair scales.",
    ["A stallholder’s pound weight is a little light. He says nobody notices. Does it matter?", [["No; the difference is small.", "Small cheats add up and betray the trust of the market.", "It is small."], ["Yes; it cheats every buyer, and fair measures are what the market’s trust rests on.", "Yes.", "Strict."], ["Only if someone complains.", "It is wrong whether or not anyone complains.", "Complaints."]], 1],
    ["Slate: how many ounces in 3 lb? How many pints in 2 gallons?", [["How many ounces in 3 lb?", ["48", "36", "16"], "3 times 16."], ["How many pints in 2 gallons?", ["16", "8", "4"], "2 times 8."]]],
    ["Resolved: measures are only a matter of custom.", [["Why are measures agreed?", ["So that trade is fair", "Only by custom", "No reason"], "Fairness."], ["How many feet are there in a yard?", ["Three", "Two", "Twelve"], "Three."]]],
    [["How many ounces are there in a pound?", ["Sixteen", "Twelve", "Ten"], "Sixteen."], ["How many pints are there in a gallon?", ["Eight", "Four", "Two"], "Eight."]]),
  S("Long multiplication and division", ["Long multiplication breaks a number into tens and units, multiplies by each, and adds the results.", "Long division shares out step by step: divide, multiply, subtract, bring down.", "Check a division by multiplying the answer back by the divisor."], "Reading: place value; the steps of division; checking.",
    ["A pupil makes 144 divided by 12 into 11, and checks by multiplying 11 by 12, getting 132. What does the check show?", [["Nothing.", "132 is not 144, so the answer is wrong.", "The check."], ["The answer is wrong; 144 divided by 12 is 12.", "Yes. The check caught the mistake.", "Wrong."], ["The check must be wrong.", "The check is right.", "The check."]], 1],
    ["Slate: work out 23 x 14 and 156 divided by 12.", [["What is 23 x 14?", ["322", "312", "282"], "23 times 10 plus 23 times 4."], ["What is 156 divided by 12?", ["13", "12", "14"], "Division."]]],
    ["Resolved: checking answers wastes time.", [["What does checking save?", ["Mistakes going unnoticed", "Nothing", "Time"], "Mistakes."], ["How do you check a division?", ["Multiply the answer back", "Divide again the same way", "Guess"], "Multiply back."]]],
    [["How do you check a division?", ["Multiply the answer by the divisor", "Add them", "Ignore it"], "Multiply back."], ["What is 23 x 14?", ["322", "312", "300"], "322."]]),
]};

// ================================================================ the Common School (schools.js subjects)
BANK['school:nature'] = { inst: "the Common School", field: "the natural world", sessions: [
  S("The water cycle", ["Water goes round and round. The sun warms rivers, lakes and seas, and the water rises as vapour into the air.", "High up the vapour cools and gathers into clouds; from the clouds it falls as rain or snow.", "The rain runs into streams and rivers, and the rivers carry it back to the sea, where the round begins again."], "Reading: evaporation, clouds, rain, rivers back to the sea.",
    ["A pupil says rain comes from holes in the clouds, like water from a watering can. How do you answer?", [["Agree; it looks like that.", "Clouds are made of tiny drops, not held in a vessel.", "It looks like it."], ["Explain that clouds are made of tiny drops of water that join and grow heavy until they fall.", "Yes. The explanation matches what is seen.", "Complicated."], ["Say nobody knows.", "A good deal is known.", "Modest."]], 1],
    ["Picture: sun over a lake, clouds above hills, rain, a stream running down to the river.", [["What makes the water rise from the lake?", ["The warmth of the sun", "The wind only", "The fish"], "Evaporation."], ["Where does the river carry the water?", ["Back toward the sea", "Up to the clouds directly", "Into the hills"], "Back to the sea."]]],
    ["Resolved: rain is new water made in the sky.", [["Where does rainwater come from?", ["Water that rose from rivers, lakes and seas", "Nowhere", "The clouds themselves"], "Cycle."], ["Is water lost in the cycle?", ["No; it goes round", "Yes", "Sometimes"], "Cycle."]]],
    [["What makes water rise into the air?", ["The warmth of the sun", "The moon", "The wind only"], "Evaporation."], ["What are clouds made of?", ["Tiny drops of water", "Smoke", "Cotton"], "Drops."]]),
  S("Seeds and how plants grow", ["A seed holds a tiny plant and food to start it growing. Given water, warmth and air, it sprouts.", "The root grows down to take up water; the shoot grows up toward the light.", "Plants make their food in their leaves, using light. Later they flower and make new seeds."], "Reading: germination; roots and shoots; leaves and light; seeds again.",
    ["A pupil plants beans in dry sand in a dark cupboard and says they will not grow because the seeds are bad. What else could it be?", [["Nothing; the seeds are bad.", "The seeds lack water and the seedlings will lack light.", "Bad seeds."], ["The seeds have no water, and even if they sprout, the cupboard is dark.", "Yes. Check the conditions before blaming the seeds.", "Conditions."], ["Beans never grow indoors.", "They can.", "Indoors."]], 1],
    ["Experiment: three pots of beans; A watered in the light, B dry in the light, C watered in a dark cupboard.", [["Which pot should sprout and grow well?", ["A", "B", "C"], "Water and light."], ["Which way does the root grow?", ["Down", "Up", "Sideways"], "Down."]]],
    ["Resolved: plants get their food from the soil.", [["What else do plants need to make food?", ["Light, air and water, used in the leaves", "Only soil", "Nothing"], "Leaves."], ["What does soil provide?", ["Water and minerals", "All food", "Light"], "Minerals."]]],
    [["What does a seed need to sprout?", ["Water, warmth and air", "Only light", "Only soil"], "Conditions."], ["Which part of the plant takes up water?", ["The root", "The flower", "The fruit"], "Root."]]),
  S("The seasons and the weather", ["The year turns through four seasons: spring, summer, autumn and winter.", "In spring plants bud and days lengthen; in summer the days are long and warm; in autumn leaves fall; in winter days are short and cold.", "Weather is what the air does from day to day; climate is the usual weather of a place over many years."], "Reading: the seasons; weather and climate.",
    ["After a warm day in January a pupil says winter is over. Is one warm day enough to say so?", [["Yes; it is warm.", "One day is weather, not the season.", "Warm."], ["No; one day is weather, and the season is known from the longer pattern.", "Yes. Weather and season differ.", "No."], ["Yes, if it is sunny.", "No.", "Sunny."]], 1],
    ["Chart: day length and average temperature for each month in Esopus.", [["In which season are the days shortest?", ["Winter", "Summer", "Spring"], "Winter."], ["What is climate?", ["The usual weather of a place over many years", "Today’s weather", "The wind"], "Climate."]]],
    ["Resolved: weather and climate are the same thing.", [["How do they differ?", ["Weather is day to day; climate is the long pattern", "They do not", "Climate is colder"], "Difference."], ["Which describes a place over many years?", ["Climate", "Weather", "A forecast"], "Climate."]]],
    [["When do leaves usually fall?", ["In autumn", "In spring", "In summer"], "Autumn."], ["What is weather?", ["What the air does from day to day", "The seasons", "The climate"], "Day to day."]]),
  S("Rivers, hills and the land", ["Rivers begin as small streams in the hills and grow as other streams join them.", "Flowing water wears away the land and carries soil downstream, laying it down where the river slows.", "Hills, valleys and plains are shaped over long ages by water, frost and wind."], "Reading: streams and tributaries; erosion and deposit; shaping of the land.",
    ["A pupil says the valley was always there, just as it is now. What does the river tell us?", [["Agree; valleys do not change.", "Rivers cut and reshape valleys.", "Always."], ["The river has cut into the land and carried material away over a very long time.", "Yes.", "Long time."], ["People dug it.", "Not usually.", "People."]], 1],
    ["Map: small streams in the hills joining to form a river that widens toward the sea.", [["What is a stream that joins a river called?", ["A tributary", "A delta", "A pond"], "Tributary."], ["Where does a river lay down soil?", ["Where it slows, often near its mouth", "Where it runs fastest", "Nowhere"], "Deposit."]]],
    ["Resolved: the land never changes.", [["What changes it?", ["Water, frost, wind and living things", "Nothing", "Only people"], "Forces."], ["Is the change fast?", ["Usually very slow", "Always fast", "Never"], "Slow."]]],
    [["Where do rivers often begin?", ["As streams in the hills", "In the sea", "In towns"], "Hills."], ["What does flowing water do to the land?", ["Wears it away and carries soil", "Nothing", "Builds hills only"], "Erosion."]]),
  S("Animals and their homes", ["Every animal lives where it can find food, water and shelter: its habitat.", "Animals are fitted to their homes: fish have gills and fins; birds have wings and feathers; beavers have teeth for gnawing wood.", "Animals depend on one another and on plants, in chains of feeding."], "Reading: habitats; adaptation; food chains.",
    ["A pupil wants to keep a river fish in a bowl of water with no plants. What should be considered?", [["Nothing; fish live in water.", "Fish need oxygen, food and suitable water.", "Water."], ["Whether the fish will have oxygen, food and the right kind of water.", "Yes. Habitat matters.", "Fussy."], ["Fish can live anywhere.", "No.", "Anywhere."]], 1],
    ["Chart: grass, rabbit, fox.", [["What does the rabbit eat?", ["Grass", "Foxes", "Fish"], "Grass."], ["What is a habitat?", ["The place where an animal lives and finds what it needs", "A cage", "A food"], "Habitat."]]],
    ["Resolved: animals can live equally well anywhere.", [["What ties animals to places?", ["Food, water, shelter and climate", "Nothing", "Habit"], "Needs."], ["Give an example of an animal fitted to its home.", ["A fish with gills in water", "A fish in a tree", "A bird under water"], "Adaptation."]]],
    [["What is a habitat?", ["Where an animal lives and finds food, water and shelter", "A nest only", "A zoo"], "Habitat."], ["What do fish breathe with?", ["Gills", "Lungs", "Skin only"], "Gills."]]),
  S("The sky at night", ["On a clear night we see the moon and thousands of stars.", "The moon changes its shape through the month: new, crescent, half, full, and back again.", "Some stars form patterns, the constellations, which sailors and travellers used to find direction."], "Reading: moon phases; constellations; direction.",
    ["A pupil says the moon makes its own light. How can we tell?", [["It does; it is bright.", "The moon reflects sunlight.", "Bright."], ["Its phases show the sun lighting different parts of it as it moves.", "Yes.", "Phases."], ["Nobody can tell.", "We can.", "Unknown."]], 1],
    ["Chart: the moon’s shapes over a month; the Plough pointing to the North Star.", [["What does the North Star show?", ["North", "South", "East"], "North."], ["Why does the moon seem to change shape?", ["We see different parts of its sunlit side", "It shrinks", "Clouds cover it"], "Phases."]]],
    ["Resolved: the stars move across the sky, so they cannot guide anyone.", [["What stays steady?", ["The patterns, and the North Star’s place in the north", "Nothing", "Everything"], "Steady."], ["Who used the stars to find their way?", ["Sailors and travellers", "Nobody", "Only astronomers"], "Sailors."]]],
    [["Does the moon make its own light?", ["No; it reflects sunlight", "Yes", "Sometimes"], "Reflection."], ["What is a constellation?", ["A pattern of stars", "A planet", "A cloud"], "Pattern."]]),
]};
BANK['school:country'] = { inst: "the Common School", field: "the country and its government", sessions: [
  S("The Republic and its states", ["The Republic is made up of states, each with its own government, joined under one Constitution.", "Each state sends members to the Congress, which makes laws for the whole Republic.", "The head of state leads the executive, which carries the laws out."], "Reading: the states; the Congress; the executive.",
    ["A pupil says his state may ignore any law of the Congress that it dislikes. Is that so?", [["Yes; the states are free.", "The Constitution settles how the states and the Republic stand to each other.", "Free."], ["No; within its powers, a law of the Republic binds the states.", "Yes.", "Strict."], ["Only the small states must obey.", "Every state stands under the Constitution.", "Small states."]], 1],
    ["Chart: the states, their members in the Congress, and the capital.", [["Who makes laws for the whole Republic?", ["The Congress", "Each town", "The courts"], "The Congress."], ["What joins the states together?", ["The Constitution", "A river", "Trade only"], "The Constitution."]]],
    ["Resolved: the states matter more than the Republic.", [["How do they stand to each other?", ["Each has its own part under the Constitution", "The states rule everything", "The Republic rules everything"], "Each has its part."], ["What does the Constitution do?", ["Orders the powers of both", "Nothing", "Only names the states"], "Orders powers."]]],
    [["What is the Republic made up of?", ["States joined under the Constitution", "Colonies", "Cities only"], "States."], ["Who carries out the laws?", ["The executive", "The courts", "The schools"], "The executive."]]),
  S("How we choose our representatives", ["Citizens choose their representatives by voting in elections.", "Each district elects members to speak and vote for it in the Congress.", "The vote is secret, so that nobody can force or buy a citizen’s vote."], "Reading: elections; districts; the secret ballot.",
    ["A pupil says voting is pointless, because one vote cannot decide anything. What do you answer?", [["Agree; one vote is nothing.", "Elections are decided by many single votes together.", "Pointless."], ["Each vote counts equally, and together the votes decide who represents us.", "Yes.", "Together."], ["Only the votes of the rich matter.", "Every citizen’s vote counts equally.", "Rich."]], 1],
    ["Notice: election day; polling place at the schoolhouse; polls open from seven to seven.", [["Why is the vote secret?", ["So that nobody can force or buy a citizen’s vote", "To hide the result", "No reason"], "Protection."], ["Whom does a member represent?", ["The people of the district", "Only himself", "The army"], "The district."]]],
    ["Resolved: voting is the only duty of a citizen.", [["What else does citizenship ask?", ["Obeying the law, respecting others and serving the community", "Nothing", "Only voting"], "More than voting."], ["Why does voting matter?", ["It chooses those who govern", "It does not", "For the holiday"], "Choice."]]],
    [["How are representatives chosen?", ["By citizens voting in elections", "By lot only", "By the army"], "Elections."], ["Why is the ballot secret?", ["To protect voters from pressure", "To hide fraud", "No reason"], "Protection."]]),
  S("Laws and why we have them", ["Laws are rules the community agrees to live by, made by those it chooses.", "Laws protect people and property, settle disputes and keep order.", "Laws apply to everyone, including those who govern."], "Reading: what laws are; what they do; the rule of law.",
    ["A pupil says laws only stop people doing what they want. Is that all laws do?", [["Yes; laws are only restrictions.", "Laws also protect people and let them live together.", "Restrictions."], ["No; laws also protect people and make life together possible.", "Yes.", "Protection."], ["Laws do nothing useful.", "They do.", "Nothing."]], 1],
    ["Example: a rule that carts keep to the right when crossing a narrow bridge.", [["What does this rule do?", ["Prevents collisions and disorder", "Raises taxes", "Nothing"], "Order."], ["Do laws apply to those who govern?", ["Yes", "No", "Only sometimes"], "The rule of law."]]],
    ["Resolved: the fewer laws there are, the better, always.", [["What is the balance?", ["Enough law to protect and keep order, without burdening people needlessly", "As few as possible", "As many as possible"], "Balance."], ["What happens with no laws at all?", ["Disputes are settled by force", "Perfect freedom", "Nothing"], "Force."]]],
    [["What is a law?", ["A rule the community lives by", "A suggestion", "A custom only"], "A rule."], ["What do laws do?", ["Protect people and keep order", "Only punish", "Nothing"], "Protection."]]),
  S("Taxes and what they pay for", ["Taxes are money citizens pay so that the community can pay for what everyone uses.", "Taxes pay for roads, bridges, schools, courts and the defence of the Republic.", "The Congress decides what taxes are raised and how the money is spent."], "Reading: taxes; public works; appropriation by the Congress.",
    ["A pupil says taxes are simply taken and wasted. How do you respond?", [["Agree; taxes are wasted.", "Taxes pay for things the whole community uses.", "Wasted."], ["Look at what taxes pay for: roads, schools, courts and defence.", "Yes. Judge taxes by what they provide.", "Look."], ["Taxes are always spent perfectly.", "Spending can be wasteful, which is why the Congress answers for it.", "Perfect."]], 1],
    ["Budget in shares: roads 30, schools 25, courts 10, defence 35.", [["Which item gets the largest share?", ["Defence", "Roads", "Courts"], "Defence, at 35."], ["Who decides how public money is spent?", ["The Congress", "The tax collector", "The schools"], "The Congress."]]],
    ["Resolved: paying taxes should be voluntary.", [["What would likely happen?", ["Public works would be left unpaid, as some would not contribute", "Nothing", "Everything would improve"], "Free riding."], ["Why are taxes compulsory?", ["So that all who benefit share the cost", "To punish", "No reason"], "Sharing."]]],
    [["What do taxes pay for?", ["Roads, schools, courts and defence", "Only salaries", "Nothing"], "Public things."], ["Who decides taxes?", ["The Congress", "The army", "The courts"], "The Congress."]]),
  S("Rights and duties of citizens", ["Citizens have rights: to speak, to worship, to vote, and to a fair trial.", "Rights come with duties: to obey the law, to respect the rights of others, and to serve the community.", "One person’s right ends where it would take away the rights of another."], "Reading: rights; duties; limits.",
    ["A pupil says free speech means saying anything, anywhere, to anyone. Are there limits?", [["No; speech has no limits.", "Speech that harms the rights of others may be limited.", "No limits."], ["Yes; rights are held alongside the rights and duties owed to others.", "Yes.", "Limits."], ["Speech should be forbidden altogether.", "That would destroy the right.", "Ban."]], 1],
    ["List on the board: rights of citizens; duties of citizens.", [["Which of these is a duty?", ["Obeying the law", "Freedom of speech", "A fair trial"], "A duty."], ["Which of these is a right?", ["A fair trial", "Paying taxes", "Jury service as a duty"], "A right."]]],
    ["Resolved: rights matter more than duties.", [["How are they related?", ["They go together: rights are kept by people doing their duties", "Only rights matter", "Only duties matter"], "Together."], ["Give a duty that protects a right.", ["Serving on a jury protects fair trials", "None", "Paying for sweets"], "Jury."]]],
    [["Which is a right of citizens?", ["A fair trial", "Paying taxes", "Obeying the law"], "A right."], ["Which is a duty of citizens?", ["Obeying the law", "Freedom of speech", "Freedom of worship"], "A duty."]]),
  S("The history of our town", ["Towns grow where people can live and trade: by rivers, roads and harbours.", "Old buildings, street names and records tell the story of a town.", "The town changed as mills, railways and schools came."], "Reading: where towns grow; sources of local history; change over time.",
    ["A pupil says history is only about famous people. What about the history of our own town?", [["Agree; only famous people matter.", "Ordinary families, workers and neighbours made the town.", "Famous people."], ["The town’s history was made by its families, workers and neighbours as well.", "Yes.", "Ordinary people."], ["Towns have no history.", "Every town has a history.", "None."]], 1],
    ["Sources: an old map, a mill ledger, and a street named Ferry Lane.", [["What does the name Ferry Lane suggest?", ["That a ferry once crossed the river there", "Nothing", "That a shop sold ferries"], "A ferry."], ["What can old records tell us?", ["How people lived and worked", "Nothing", "Only dates"], "Daily life."]]],
    ["Resolved: local history matters less than the history of the nation.", [["Why does local history matter?", ["It shows how ordinary people lived, and how the nation’s story touched them", "It does not", "Only national history matters"], "Local life."], ["How are the two connected?", ["National events are lived out in towns", "They are not", "They are the same"], "Connection."]]],
    [["What can street names sometimes tell us?", ["Something of the town’s past", "Nothing", "The weather"], "The past."], ["Where do towns often grow?", ["By rivers, roads and harbours", "Only on mountains", "Equally anywhere"], "Good sites."]]),
]};
BANK['school:places'] = { inst: "the Common School", field: "geography", sessions: [
  S("Reading a map", ["A map is a drawing of a place as seen from above. It uses signs for rivers, roads, towns and hills.", "The key explains the signs. The scale tells how a distance on the map matches a distance on the ground.", "North is usually at the top of the map."], "Reading: signs, key, scale and north.",
    ["A pupil measures two inches between two towns on a map and says they are two miles apart. What has been left out?", [["Nothing; inches and miles are the same.", "The scale is needed to turn map distance into real distance.", "Same."], ["The scale, which tells what distance one inch on the map stands for.", "Yes.", "Scale."], ["The key.", "The key explains the signs, not distances.", "Key."]], 1],
    ["Map: scale of one inch to five miles; two towns three inches apart.", [["How far apart are the towns?", ["Fifteen miles", "Three miles", "Five miles"], "Three times five."], ["What does the key explain?", ["The signs used on the map", "Only the scale", "The title"], "Signs."]]],
    ["Resolved: a map is just a picture.", [["What makes a map more than a picture?", ["Its signs, scale and direction", "Nothing", "Its colours"], "Map features."], ["Why does scale matter?", ["It lets us find real distances", "It does not", "For decoration"], "Distance."]]],
    [["Where is north usually on a map?", ["At the top", "At the bottom", "On the left"], "At the top."], ["What does the scale of a map tell?", ["How distances on the map match distances on the ground", "The signs", "The colours"], "Distances."]]),
  S("The compass and directions", ["The compass has four chief points: north, south, east and west.", "Between them lie north-east, south-east, south-west and north-west.", "The compass needle points to the north."], "Reading: the points of the compass; the needle.",
    ["A pupil says the sun rises in the west. How would you help the pupil find out?", [["Agree; it does not matter.", "The sun rises in the east.", "West."], ["Suggest watching one morning: the sun rises in the east and sets in the west.", "Yes. Observation settles it.", "Observe."], ["Say directions do not matter.", "They matter for finding the way.", "No matter."]], 1],
    ["A compass rose drawn on the board.", [["Where does the sun set?", ["In the west", "In the east", "In the north"], "West."], ["What lies between north and east?", ["North-east", "South-east", "North-west"], "North-east."]]],
    ["Resolved: the compass is useful only to sailors.", [["Who else uses a compass?", ["Travellers, surveyors and walkers", "Nobody", "Only sailors"], "Many users."], ["What does the compass give?", ["Direction", "Distance", "Height"], "Direction."]]],
    [["Which way does the compass needle point?", ["North", "South", "East"], "North."], ["Where does the sun rise?", ["In the east", "In the west", "In the south"], "East."]]),
  S("Rivers of the Republic", ["Rivers give water, carry goods and turn the wheels of mills.", "Towns grew along rivers and at places where rivers could be crossed.", "Rivers join one another and flow on to lakes or to the sea."], "Reading: uses of rivers; river towns; the course of a river.",
    ["A pupil says rivers are useful only for drinking water. What else are they good for?", [["Nothing else.", "Rivers carry goods and turn mills.", "Water."], ["They carry goods, give power to mills, and shape where towns grow.", "Yes.", "More uses."], ["They are only obstacles.", "They are not only obstacles.", "Obstacles."]], 1],
    ["Map: a river with towns at its crossings and a mill on its bank.", [["Why did towns grow at river crossings?", ["People and goods met and crossed there", "For the scenery", "By chance"], "Crossings."], ["What turned the mill wheel?", ["The current of the river", "Coal only", "Wind only"], "Current."]]],
    ["Resolved: rivers divide people more than they bring them together.", [["How do rivers bring people together?", ["By carrying trade and travellers between towns", "They do not", "They only divide"], "Trade."], ["When do rivers divide?", ["When they are hard to cross", "Always", "Never"], "Crossing."]]],
    [["What do rivers provide?", ["Water, transport and power", "Only water", "Nothing"], "Uses."], ["Where do rivers flow?", ["Toward lakes or the sea", "Uphill", "Nowhere"], "Down to the sea."]]),
  S("Mountains, plains and coasts", ["The land takes many forms: mountains, hills, plains, valleys and coasts.", "Plains are good for farming; mountains are harder to farm but hold timber, minerals and grazing.", "Coasts have harbours, beaches and cliffs, and towns where ships can shelter."], "Reading: landforms and their uses.",
    ["A pupil says mountains are useless land. Is that fair?", [["Yes; nothing grows there.", "Mountains hold timber, minerals, water and summer grazing.", "Useless."], ["No; mountains provide timber, minerals, water and grazing.", "Yes.", "Useful."], ["Mountains are only for climbing.", "They give more than that.", "Climbing."]], 1],
    ["Relief map: mountains in the west, plains in the middle, coast in the east.", [["Where is farming easiest?", ["On the plains", "On the mountain tops", "On the cliffs"], "Plains."], ["What is a harbour?", ["A sheltered place where ships can anchor", "A mountain", "A field"], "Harbour."]]],
    ["Resolved: the shape of the land decides how people live.", [["What else shapes how people live?", ["Their choices, tools and trade", "Nothing", "Only the land"], "Choices."], ["How does the land matter?", ["It sets conditions and possibilities", "It decides everything", "It does not matter"], "Conditions."]]],
    [["Where is farming easiest?", ["On plains", "On mountain peaks", "On cliffs"], "Plains."], ["What is a coast?", ["Where the land meets the sea", "A mountain", "A river"], "Coast."]]),
  S("Climate and crops", ["Climate helps decide which crops grow well: warmth, rainfall and the length of the growing season.", "Grain grows well on plains; orchards need shelter; some crops need a great deal of rain.", "Farmers fit their crops to the climate and the soil."], "Reading: climate, soil and crops.",
    ["A farmer plants a crop that needs long, warm summers in a cold upland valley. What is likely to happen?", [["It will thrive.", "The climate may not suit it.", "Thrive."], ["It may fail or yield poorly, because the warm season is too short.", "Yes.", "Fail."], ["Climate makes no difference to crops.", "Climate matters greatly.", "No difference."]], 1],
    ["Chart: rainfall and the main crops of each region.", [["What does a grain crop need?", ["Suitable rain, warmth and a long enough season", "Only soil", "Nothing"], "Climate."], ["What do farmers fit their crops to?", ["The climate and the soil", "Fashion", "Nothing"], "Fit."]]],
    ["Resolved: any crop can be grown anywhere.", [["Why not?", ["Climates and soils differ from place to place", "They can", "Only cost prevents it"], "Differences."], ["Can people change conditions?", ["Sometimes, with irrigation or shelter", "Never", "Always"], "Sometimes."]]],
    [["What helps decide which crops grow well?", ["Climate and soil", "Price only", "Nothing"], "Climate."], ["What do orchards often need?", ["Shelter and a suitable climate", "Mountains", "Only coasts"], "Shelter."]]),
  S("Towns, trade and routes", ["Trade follows routes: rivers, roads, canals and railways.", "Towns grow where routes meet or cross.", "Goods move from where they are made or grown to where they are needed."], "Reading: routes; towns at meeting points; the movement of goods.",
    ["A town on a newly built railway grows quickly. Why?", [["By luck.", "The railway brings trade.", "Luck."], ["The railway connects it to markets and brings goods and people.", "Yes.", "Railway."], ["Because of its name.", "No.", "Name."]], 1],
    ["Map: roads, a canal and a railway meeting at one town.", [["Why does the town grow?", ["Routes meet there", "It is old", "For the scenery"], "Meeting of routes."], ["What does trade move?", ["Goods from where they are made to where they are needed", "Nothing", "Only money"], "Goods."]]],
    ["Resolved: trade benefits only the towns.", [["Who else benefits?", ["The farms and villages that supply goods", "Nobody", "Only towns"], "Countryside."], ["How?", ["They gain markets for what they produce", "They do not", "Only towns sell"], "Markets."]]],
    [["Where do towns often grow?", ["Where routes meet", "On mountain peaks", "Nowhere in particular"], "Routes."], ["What does trade do?", ["Moves goods to where they are needed", "Stops goods moving", "Nothing"], "Moves goods."]]),
]};

// ---------------------------------------------------------------- planning a class
// The formats a period can take, in the order they rotate. Consecutive periods of a course never share a format.
export const FORMATS = ['lecture', 'seminar', 'practicum', 'moot', 'assessment'];
export const FORMAT_NAME = { lecture: 'Lecture', seminar: 'Socratic seminar', practicum: 'Practical / case study', moot: 'Moot and oral examination', assessment: 'Written assessment' };

// which syllabus a class draws on, from the caller's key (classroom_schedule 'side:<room>:<period>', college
// 'lecture:<subj>', schools 'lesson:<school>:<subj>') and its title
export function courseOf(o = {}) {
  const key = String(o.key || ''), title = String(o.title || ''), hay = (key + ' ' + title).toLowerCase();
  const m = key.match(/side:((?:mc|na|uni|cath):[a-z0-9]+)/i);
  let bank = null; const course = key.replace(/:\d+$/, '') || title || 'class';
  if (m && BANK[m[1].toLowerCase()]) bank = m[1].toLowerCase();
  if (!bank && /^lecture:/.test(key)) { const s = key.slice(8).split(':')[0]; if (BANK['college:' + s]) bank = 'college:' + s; }
  if (!bank && /^lesson:/.test(key)) { const s = key.split(':').pop(); if (BANK['school:' + s]) bank = 'school:' + s; }
  if (!bank) {
    const rules = [[/cath:theology|theology and moral/, 'cath:theology'], [/cath:history|church and republic/, 'cath:history'], [/cath:literature|literature and rhetoric/, 'cath:literature'], [/cath:science/, 'cath:science'],
      [/mc:strategy2|intelligence hall/, 'mc:strategy2'], [/mc:strategy|strategy hall/, 'mc:strategy'], [/mc:eng|engineering & artillery/, 'mc:eng'], [/mc:const|constitutional & history/, 'mc:const'],
      [/na:nav|navigation & seamanship/, 'na:nav'], [/na:hist|naval history/, 'na:hist'], [/na:ahw|seamanship lecture/, 'na:ahw'], [/na:ahe|engineering lecture hall/, 'na:ahe']];
    for (const [re, b] of rules) if (re.test(hay)) { bank = b; break; }
  }
  if (!bank && /air force/.test(hay)) bank = 'mc:strategy';
  if (!bank && /naval academy/.test(hay)) bank = 'na:nav';
  if (!bank && /military college/.test(hay)) bank = 'college:orders';
  if (!bank && /st\.? brigid|catholic college/.test(hay)) bank = 'cath:theology';
  if (!bank && /university|grantham|provincial|college/.test(hay)) bank = 'uni:hist';
  if (!bank) bank = 'school:country';
  return { course, bank };
}

const ANGLES = ['', ' Looked at again from the side of practice: what would you do differently on the day?', ' Returned to with a harder case: where does the rule bend, and where must it hold?'];

function histOf(G) {
  const s = G.career.s;
  const seen = (s.seenLessons && typeof s.seenLessons === 'object' && !Array.isArray(s.seenLessons)) ? s.seenLessons : (s.seenLessons = {});
  const idx = (s.lectureIndex && typeof s.lectureIndex === 'object' && !Array.isArray(s.lectureIndex)) ? s.lectureIndex : (s.lectureIndex = {});
  return { s, seen, idx };
}

// choose this period: the next session of the course's syllabus not yet seen this cycle, and the next format in rotation.
// Deterministic: depends only on the saved history (and the day, used only to choose where a fresh course starts).
export function planClassSession(G, o = {}) {
  const { s, seen, idx } = histOf(G);
  const { course, bank } = courseOf(o);
  const sessions = BANK[bank].sessions, N = sessions.length;
  const h = seen[course] && typeof seen[course] === 'object' ? seen[course] : (seen[course] = { seen: [], prompts: [], cycle: 0 });
  if (!Array.isArray(h.seen)) h.seen = [];
  if (!Array.isArray(h.prompts)) h.prompts = [];
  const n = Number.isFinite(idx[course]) ? idx[course] : 0;
  if (h.seen.length >= N) { const lastPick = h.seen[h.seen.length - 1]; h.seen = []; h.cycle = (h.cycle || 0) + 1; h.afterLast = lastPick; }
  const start = n === 0 && !h.seen.length ? Math.abs((s.day | 0)) % N : 0;
  let pick = -1;
  for (let i = 0; i < N; i++) { const k = (start + n + i) % N; if (!h.seen.includes(k)) { pick = k; break; } }
  if (pick < 0) pick = (start + n) % N;
  // a new cycle must not open on the session that closed the last one
  if (h.cycle && h.seen.length === 0 && h.afterLast === pick && N > 1) { h.seen = []; pick = (pick + 1) % N; h.seen.push(pick); }
  h.seen.push(pick);
  const format = FORMATS[n % FORMATS.length];
  idx[course] = n + 1;
  h.last = { n, pick, format, day: s.day };
  return { course, bank, inst: BANK[bank].inst, field: BANK[bank].field, n, cycle: h.cycle || 0, index: pick, format, session: sessions[pick], history: h };
}

const lc = (x) => String(x || '').charAt(0).toLowerCase() + String(x || '').slice(1);

// build the lesson (the {t, board, steps} runLesson plays) for a planned period
export function buildSessionLesson(G, o, plan) {
  const S0 = plan.session, f = plan.format, angle = ANGLES[Math.min(plan.cycle, ANGLES.length - 1)] || '';
  const beats = S0.lec, last = beats.length;
  const board = [S0.t.toUpperCase(), ...beats.map((b, i) => ['I', 'II', 'III', 'IV'][i] + '. ' + b.split(/[.:;]/)[0].split(' ').slice(0, 7).join(' '))];
  const steps = [];
  const fname = FORMAT_NAME[f];
  steps.push(['T', 'Today: ' + lc(S0.t) + '. This period is a ' + lc(fname) + '. ' + (f === 'lecture' ? 'I shall teach it through, with your notes to take down, and I shall ask the room as we go.' : 'First the substance, briefly; then the work is yours.'), 0]);
  if (f === 'lecture') {
    beats.forEach((b, i) => {
      steps.push(['T', b, i + 1]);
      if (i === 1) { const q = S0.exam[0]; steps.push(['Q', q[0], q[1], q[2], i + 1]); }
    });
    steps.push(['T', 'Notes for your reading: ' + S0.note.replace(/^Reading:\s*/, '') + angle, last]);
    const q = S0.prac[1][0] || S0.exam[1];
    steps.push(['Y', q[0], q[1], q[2], last]);
    steps.push(['T', 'To close: ' + lc(S0.t) + ' comes down to this: ' + lc(beats[beats.length - 1]), last]);
  } else {
    steps.push(['T', beats[0], 1]);
    steps.push(['T', beats[beats.length - 1], Math.min(2, last)]);
    if (f === 'seminar') {
      const [dil, pos] = S0.sem;
      steps.push(['T', 'Seminar. There is no prize for the quickest answer here, only for the best argued. Listen to one another.', last]);
      steps.push(['P', dil + angle, pos.map((p) => p[0]), pos.map((p) => p[1]), pos.map((p) => p[2]), S0.sem[2], last]);
      steps.push(['T', 'Write down the strongest argument you heard against your own view; that is the one to answer in your essay.', last]);
    } else if (f === 'practicum') {
      steps.push(['T', 'Practical work. Here is the material: ' + S0.prac[0] + angle, last]);
      S0.prac[1].forEach((q, i) => steps.push(['Y', (i ? 'Next. ' : '') + q[0], q[1], q[2], last]));
      steps.push(['T', 'That is the exercise. Check your working against your notes before next time.', last]);
    } else if (f === 'moot') {
      steps.push(['T', 'Moot. The thesis before the house: ' + S0.moot[0] + ' You will defend or oppose it, and I shall follow up.' + angle, last]);
      S0.moot[1].forEach((q, i) => steps.push(['Y', (i ? 'Follow-up from the chair. ' : 'Your submission. ') + q[0], q[1], q[2], last]));
      steps.push(['T', 'The chair thanks counsel. A good submission answers the question that was asked, not the one you wished for.', last]);
    } else if (f === 'assessment') {
      const hist = plan.history;
      const pool = [];
      const sessions = BANK[plan.bank].sessions;
      for (let d = 0; d < sessions.length; d++) { const k = (plan.index + d) % sessions.length; sessions[k].exam.forEach((q, j) => pool.push({ id: plan.bank + ':' + k + ':' + j, q })); }
      let fresh = pool.filter((p) => !hist.prompts.includes(p.id));
      if (fresh.length < 3) { hist.prompts = []; fresh = pool; }
      const take = fresh.slice(0, 4);
      take.forEach((p) => hist.prompts.push(p.id));
      steps.push(['T', 'Written assessment, short answers on your slates. It covers ' + lc(S0.t) + ' and what we have done before it. Answer carefully.' + angle, last]);
      take.forEach((p, i) => steps.push(['Y', 'Question ' + (i + 1) + '. ' + p.q[0], p.q[1], p.q[2], last]));
      plan.prompts = take.map((p) => p.id);
      steps.push(['T', 'Slates down. Your marks go in the class book.', last]);
    }
  }
  return { ...(o.les || {}), t: S0.t, board, steps, format: f, formatName: fname, sessionIndex: plan.index, course: plan.course };
}

// plan and build in one go (records history)
export function classSessionFor(G, o = {}) {
  const plan = planClassSession(G, o);
  const les = buildSessionLesson(G, o, plan);
  return { plan, les };
}
