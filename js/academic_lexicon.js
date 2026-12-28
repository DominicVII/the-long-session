// JAP-88 academic lexicon: every school, lecture hall and course in One Nation, Under, ME.
// Institutions from institutions.js, academies.js, schools.js, college.js; halls from world/collegeoffice.js and
// world/academyshowcase.js; courses and lessons from schools.js, college.js, the 3-term calendar in terms.js,
// and the Academy's fields and open questions in academydata.js.

export const INSTITUTIONS = [
  { id: 'mil', name: 'the Military College', city: 'Nieuw Oranje', kind: 'academy', head: 'the Commandant', learners: 'cadets', one: 'cadet', end: 'passing out as a lieutenant' },
  { id: 'nav', name: 'the Naval Academy', city: 'Nieuw Oranje', kind: 'academy', head: 'the Commodore', learners: 'midshipmen', one: 'midshipman', end: 'commissioning' },
  { id: 'esopus', name: 'Esopus University', city: 'Nieuw Oranje', kind: 'college', head: 'the Rector', learners: 'students', one: 'student', end: 'graduation' },
  { id: 'haven', name: 'the Havenport College of Navigation and Trade', city: 'Havenport', kind: 'college', head: 'the Rector', learners: 'students', one: 'student', end: 'graduation' },
  { id: 'coal', name: 'the Coalport School of Mines', city: 'Coalport', kind: 'college', head: 'the Rector', learners: 'students', one: 'student', end: 'graduation' },
  { id: 'haarlem', name: 'Nieuw Haarlem College', city: 'Nieuw Haarlem', kind: 'college', head: 'the Rector', learners: 'students', one: 'student', end: 'graduation' },
  { id: 'river', name: 'the Riverbend College of Medicine', city: 'Riverbend', kind: 'college', head: 'the Rector', learners: 'students', one: 'student', end: 'graduation' },
  { id: 'common', name: 'the Common School', city: '', kind: 'school', head: 'the schoolmaster', learners: 'pupils', one: 'pupil', end: 'leaving school' },
];

// every classroom / lecture hall, with what is taught there
export const CLASSROOMS = [
  { inst: 'mil', name: 'the Lecture Theatre', subj: 'the standing courses', terms: ['map reading', 'navigation', 'field first aid', 'supply and movement', 'orders and command'] },
  { inst: 'mil', name: 'Strategy Hall', subj: 'tactics, maps and the war game', terms: ['tactics', 'the war game', 'terrain', 'manoeuvre', 'flanking'] },
  { inst: 'mil', name: 'the senior Strategy Hall', subj: 'the senior class and its campaigns', terms: ['campaigns', 'logistics', 'operational planning', 'lines of supply'] },
  { inst: 'mil', name: 'Constitutional & History Hall', subj: 'the Constitution, the Congresses and the record', terms: ['the Constitution', 'the Congresses', 'the separation of powers', 'military history'] },
  { inst: 'mil', name: 'Engineering & Artillery Hall', subj: 'bridges, fortification and the guns', terms: ['pontoon bridges', 'fortification', 'ballistics', 'the guns', 'sapping'] },
  { inst: 'mil', name: 'the School Halls corridor', subj: 'the way between the classrooms', terms: ['the notice board', 'the class lists'] },
  { inst: 'mil', name: 'the Cadets’ Mess', subj: 'meals and mess discipline', terms: ['mess kit', 'table order'] },
  { inst: 'mil', name: 'the Library', subj: 'reading and study', terms: ['the shelves', 'the atlases'] },
  { inst: 'nav', name: 'Navigation & Seamanship Hall', subj: 'charts, the sextant and the handling of ships', terms: ['dead reckoning', 'the sextant sight', 'chart work', 'knots and splices', 'the tides'] },
  { inst: 'nav', name: 'Naval History & Strategy Hall', subj: 'fleets, blockades and sea power', terms: ['the blockade', 'fleet actions', 'sea power', 'convoy'] },
  { inst: 'nav', name: 'the seamanship yard', subj: 'sail and arms drill', terms: ['sail drill', 'rigging', 'the manual of arms'] },
  { inst: 'esopus', name: 'the Lecture Hall of Law', subj: 'the Constitution, the courts and the statutes', terms: ['sources of law', 'the separation of powers', 'precedent', 'statute'] },
  { inst: 'esopus', name: 'the Lecture Hall of History', subj: 'the founding and the Congresses', terms: ['the first Congress', 'the Charter debates', 'the founding'] },
  { inst: 'esopus', name: 'the Lecture Hall of Political Economy', subj: 'trade, money and the mills', terms: ['prices and the grain trade', 'the treasury and the debt', 'supply and demand'] },
  { inst: 'esopus', name: 'the Lecture Hall of Natural Philosophy', subj: 'mechanics, optics and the sciences', terms: ['motion and force', 'light and lenses', 'the laboratory'] },
  { inst: 'common', name: 'the Common School classroom', subj: 'the day’s lessons', terms: ['the blackboard', 'the slates', 'the primer'] },
];

// the standing syllabus of the 3-term calendar (spring, summer, autumn), by lecture hour
export const COURSES = {
  common: [
    { h: 9, title: 'Reading and writing', lessons: ['What a sentence needs', 'Its and it’s', 'There, their and they’re', 'A letter to your member'], terms: ['subject and verb', 'the apostrophe', 'spelling', 'handwriting', 'composition'] },
    { h: 10, title: 'Sums', lessons: ['Per cents', 'Fractions', 'Interest', 'The average'], terms: ['per cent', 'fractions', 'simple interest', 'compound interest', 'the average', 'long division'] },
    { h: 11, title: 'The natural world', lessons: ['The water’s round', 'Thunder and lightning', 'What a leaf does', 'Levers'], terms: ['evaporation', 'condensation', 'lightning', 'photosynthesis', 'the lever', 'the fulcrum'] },
    { h: 13, title: 'The country', lessons: ['How a law is made', 'Who does what', 'Counting a vote'], terms: ['a bill', 'the vote', 'the Congress', 'the states'] },
    { h: 14, title: 'Geography', lessons: ['The states', 'Our neighbours', 'Reading a map'], terms: ['the states', 'the rivers', 'the realms', 'a map', 'the compass rose'] },
  ],
  mil: [
    { h: 9, title: 'Map reading', lessons: ['Grid references', 'Scale and distance', 'Contours', 'Bearings', 'Grid and magnetic north'], terms: ['grid references', 'scale', 'contours', 'bearings', 'magnetic north', 'declination'] },
    { h: 10, title: 'Navigation', lessons: ['Pacing and time'], terms: ['the compass', 'pacing', 'the stars', 'night marching', 'dead reckoning'] },
    { h: 11, title: 'Field first aid', lessons: ['The first minutes', 'Chest compressions', 'Bleeding and shock', 'Burns'], terms: ['the airway', 'chest compressions', 'a tourniquet', 'shock', 'burns', 'the stretcher'] },
    { h: 13, title: 'Supply and movement', lessons: ['Feeding a company', 'Moving by road', 'The load a man carries'], terms: ['rations', 'water', 'fuel', 'loads', 'march tables'] },
    { h: 14, title: 'Orders and command', lessons: ['The five-paragraph order', 'The chain of command', 'The laws of war'], terms: ['the five-paragraph order', 'the chain of command', 'the laws of war', 'intent'] },
  ],
  nav: [
    { h: 9, title: 'Navigation and chart work', lessons: ['Dead reckoning', 'The sextant sight', 'Chart work'], terms: ['dead reckoning', 'the sextant', 'chart work', 'fixes', 'soundings'] },
    { h: 10, title: 'Seamanship', lessons: ['Knots and splices', 'Sail handling'], terms: ['knots', 'splices', 'rigging', 'the helm', 'lines'] },
    { h: 11, title: 'Naval history and strategy', lessons: ['The blockade', 'Fleet actions'], terms: ['the blockade', 'fleet actions', 'sea power', 'convoy'] },
    { h: 13, title: 'Seamanship and signals', lessons: ['Signals'], terms: ['signal flags', 'the watch', 'the log'] },
    { h: 14, title: 'Orders and command at sea', lessons: ['The chain of command'], terms: ['the chain of command', 'standing orders', 'the laws of war'] },
  ],
  esopus: [
    { h: 9, title: 'Law', lessons: ['Sources of law', 'The separation of powers'], terms: ['sources of law', 'precedent', 'statute', 'the courts'] },
    { h: 10, title: 'History', lessons: ['The first Congress', 'The Charter debates'], terms: ['the founding', 'the first Congress', 'the Charter debates'] },
    { h: 11, title: 'Political economy', lessons: ['Prices and the grain trade', 'The treasury and the debt'], terms: ['prices', 'the grain trade', 'the treasury', 'the debt'] },
    { h: 13, title: 'Natural philosophy', lessons: ['Motion and force', 'Light and lenses'], terms: ['motion', 'force', 'light', 'lenses'] },
    { h: 14, title: 'Natural philosophy', lessons: ['The laboratory'], terms: ['the laboratory', 'measurement'] },
  ],
};
COURSES.haven = [
  { h: 9, title: 'Navigation', lessons: ['Coastal navigation', 'The tides'], terms: ['coastal navigation', 'the tides', 'the chart', 'bearings'] },
  { h: 10, title: 'Trade and accounts', lessons: ['Bills of lading', 'Bookkeeping'], terms: ['bills of lading', 'bookkeeping', 'freight rates', 'insurance'] },
  { h: 11, title: 'Commercial arithmetic', lessons: ['Exchange'], terms: ['exchange', 'interest', 'tonnage'] },
  { h: 13, title: 'Maritime law', lessons: ['Contracts of carriage'], terms: ['contracts', 'salvage', 'maritime law'] },
  { h: 14, title: 'Geography of trade', lessons: ['Ports and routes'], terms: ['ports', 'sea routes', 'cargoes'] },
];
COURSES.coal = [
  { h: 9, title: 'Geology and surveying', lessons: ['Seams and strata', 'Surveying'], terms: ['seams', 'strata', 'surveying', 'the theodolite'] },
  { h: 10, title: 'Mine engineering', lessons: ['Shafts and ventilation'], terms: ['shafts', 'ventilation', 'supports', 'drainage'] },
  { h: 11, title: 'Mine safety', lessons: ['Firedamp', 'Rescue'], terms: ['firedamp', 'safety lamps', 'rescue', 'roof falls'] },
  { h: 13, title: 'Chemistry of coal and metals', lessons: ['Assaying'], terms: ['assaying', 'coke', 'ores'] },
  { h: 14, title: 'Mechanics and machinery', lessons: ['Winding engines'], terms: ['winding engines', 'pumps', 'haulage'] },
];
COURSES.haarlem = [
  { h: 9, title: 'Letters and rhetoric', lessons: ['Composition', 'Debate'], terms: ['composition', 'rhetoric', 'debate'] },
  { h: 10, title: 'Mathematics', lessons: ['Algebra', 'Geometry'], terms: ['algebra', 'geometry', 'proof'] },
  { h: 11, title: 'Natural science', lessons: ['Observation'], terms: ['observation', 'experiment', 'classification'] },
  { h: 13, title: 'History and civics', lessons: ['The Congresses'], terms: ['the Congresses', 'civics', 'the states'] },
  { h: 14, title: 'Languages', lessons: ['Translation'], terms: ['translation', 'grammar', 'Latin'] },
];
COURSES.river = [
  { h: 9, title: 'Anatomy', lessons: ['The bones', 'The circulation'], terms: ['the bones', 'the circulation', 'the organs'] },
  { h: 10, title: 'Physiology', lessons: ['Breathing', 'Digestion'], terms: ['breathing', 'digestion', 'the pulse'] },
  { h: 11, title: 'Medicine and diagnosis', lessons: ['Taking a history', 'Fever'], terms: ['diagnosis', 'fever', 'symptoms'] },
  { h: 13, title: 'Surgery and nursing', lessons: ['Wounds', 'Cleanliness'], terms: ['wounds', 'dressings', 'cleanliness', 'nursing'] },
  { h: 14, title: 'Apothecary and materia medica', lessons: ['Doses'], terms: ['doses', 'remedies', 'the dispensary'] },
];

// the Academy's fields of inquiry (academydata.js): fellows and researchers talk about their own field
export const ACADEMY_FIELDS = ['Number and counting', 'Geometry', 'Algebra', 'Calculus', 'Probability and statistics', 'Linear algebra and vector spaces', 'Formal logic and computability', 'Information theory', 'Classical mechanics', 'Optics and the wave nature of light', 'Thermodynamics', 'Electricity and magnetism', 'Special relativity', 'Quantum mechanics', 'General relativity', 'Statistical mechanics', 'Nuclear physics', 'Elements and chemical reactions', 'The periodic law', 'Chemical bonding and thermochemistry', 'Materials science', 'Cell theory', 'Evolution by natural selection', 'Genetics', 'The structure of DNA', 'Germ theory and immunology', 'Neuroscience', 'Ecology and systems biology', 'Geology and deep time', 'Plate tectonics', 'Celestial mechanics', 'Climate science', 'Algorithms and complexity', 'Machine learning', 'Logic', 'Ethics', 'Epistemology', 'Political philosophy', 'Decision theory and game theory', 'Psychology', 'Cognitive science', 'Linguistics', 'Economics', 'Law and constitutional design', 'History and historiography', 'Comparative religion and theology'];

export const TERMS = [
  { k: 'spring', name: 'the spring term', m0: 0, m1: 3 },
  { k: 'summer', name: 'the summer term', m0: 4, m1: 7 },
  { k: 'autumn', name: 'the autumn term', m0: 8, m1: 11 },
];
const ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MS = ML.map((_, i) => ML.slice(0, i).reduce((a, n) => a + n, 0));
const monday = (d) => d - ((d - 1) % 7);
// same calendar as terms.js termOf
export function termOfDay(day) {
  const d0 = (day || 1) - 1, y = Math.floor(d0 / 365), doy = d0 % 365; let mo = 0; while (mo < 11 && doy >= MS[mo + 1]) mo++;
  const T = TERMS.find((t) => mo >= t.m0 && mo <= t.m1);
  const start = y * 365 + MS[T.m0] + 1, end = y * 365 + (T.m1 === 11 ? 365 : MS[T.m1 + 1]);
  const weeks = Math.floor((monday(end) - monday(start)) / 7) + 1, week = Math.floor((monday(day) - monday(start)) / 7) + 1;
  return { k: T.k, name: T.name, week, weeks, part: ((day - 1) % 7) + 1 };
}

// study, grading and classroom-discussion vocabulary, tagged like the main lexicon
export const ACA_NOUNS = [
  'classroom', 'lecture hall', 'lectern', 'blackboard', 'chalk', 'slate', 'desk', 'bench', 'primer', 'textbook', 'notebook', 'syllabus', 'curriculum', 'timetable', 'term', 'semester', 'lecture', 'lesson', 'seminar', 'tutorial', 'recitation', 'reading', 'homework', 'assignment', 'essay', 'problem set', 'exercise', 'exercise book', 'revision', 'study', 'coursework', 'course', 'subject', 'topic', 'chapter', 'passage', 'exercise sheet', 'examination', 'exam', 'test', 'quiz', 'oral', 'viva', 'assessment', 'mark', 'marks', 'grade', 'grades', 'grading', 'report', 'report card', 'standing', 'rank order', 'merit', 'distinction', 'honours', 'pass', 'failure', 'resit', 'credit', 'attendance', 'roll call', 'register', 'absence', 'lateness', 'demerit', 'conduct', 'discipline', 'drill', 'parade', 'inspection', 'graduation', 'diploma', 'commission', 'bursary', 'scholarship', 'tuition', 'fees', 'library', 'librarian', 'archive', 'atlas', 'chart', 'globe', 'map', 'compass', 'sextant', 'protractor', 'ruler', 'slide rule', 'abacus', 'laboratory', 'specimen', 'experiment', 'hypothesis', 'proof', 'theorem', 'formula', 'equation', 'fraction', 'decimal', 'percentage', 'average', 'diagram', 'sketch', 'notes', 'margin', 'footnote', 'citation', 'source', 'quotation', 'argument', 'thesis', 'premise', 'conclusion', 'example', 'question', 'answer', 'discussion', 'debate', 'presentation', 'demonstration', 'field trip', 'practical', 'instructor', 'teacher', 'schoolmaster', 'schoolmistress', 'professor', 'lecturer', 'tutor', 'fellow', 'rector', 'dean', 'faculty', 'academic board', 'commandant', 'superintendent', 'pupil', 'student', 'cadet', 'midshipman', 'classmate', 'roommate', 'upper class', 'first year', 'senior class', 'plebe', 'proctor', 'prefect', 'monitor', 'head boy', 'valedictorian', 'graduate', 'alumnus', 'prize', 'ribbon', 'commendation', 'reprimand', 'demerits', 'curfew', 'lights out', 'reveille', 'mess', 'dormitory', 'barracks room', 'study hall', 'quadrangle', 'campus', 'courtyard', 'playground', 'satchel', 'inkwell', 'pen', 'pencil', 'eraser', 'blotter', 'exercise drill', 'recap', 'summary', 'outline', 'draft', 'correction', 'feedback', 'progress', 'improvement', 'effort', 'diligence', 'aptitude', 'talent', 'curiosity', 'concentration', 'memory work', 'rote learning', 'understanding', 'reasoning', 'judgement', 'scholarship fund', 'endowment', 'term report', 'graduation day', 'prize giving', 'class list', 'seating plan', 'bell', 'recess', 'break', 'study group', 'cramming', 'deadline', 'due date', 'submission', 'marking', 'answer sheet', 'question paper', 'invigilator', 'pass mark', 'class average', 'top of the class', 'bottom of the class', 'catch-up', 'extra lesson', 'remedial work', 'honour roll', 'conduct sheet', 'demerit list',
];
export const ACA_ADJS = ['diligent', 'studious', 'attentive', 'absent-minded', 'thorough', 'careless', 'promising', 'gifted', 'behind', 'ahead', 'prepared', 'unprepared', 'graded', 'ungraded', 'compulsory', 'optional', 'advanced', 'elementary', 'intermediate', 'theoretical', 'practical', 'applied', 'academic', 'scholastic', 'curricular', 'extracurricular', 'written', 'oral', 'rigorous', 'demanding', 'lenient', 'strict', 'fair', 'partial', 'punctual', 'late', 'correct', 'incorrect', 'legible', 'illegible', 'neat', 'untidy', 'top', 'bottom', 'average', 'outstanding', 'satisfactory', 'unsatisfactory', 'improving', 'slipping', 'keen', 'bored', 'puzzled', 'confident', 'nervous', 'exam-ready', 'well-read', 'learned', 'scholarly', 'tutorial', 'weekly', 'termly', 'final', 'midterm', 'mock'];
export const ACA_VERBS = ['study', 'revise', 'learn', 'teach', 'lecture', 'attend', 'memorise', 'recite', 'review', 'practise', 'drill', 'examine', 'grade', 'mark', 'assess', 'pass', 'fail', 'resit', 'enrol', 'graduate', 'matriculate', 'submit', 'hand in', 'assign', 'discuss', 'debate', 'question', 'answer', 'explain', 'demonstrate', 'prove', 'solve', 'calculate', 'translate', 'summarise', 'outline', 'annotate', 'underline', 'copy', 'cram', 'skip', 'tutor', 'coach', 'supervise', 'invigilate', 'promote', 'repeat', 'graduate', 'commission', 'enlist', 'expel', 'suspend', 'commend', 'reprimand'];

export function academicWordCount() {
  const s = new Set();
  const add = (t) => String(t).toLowerCase().replace(/[’']/g, "'").split(/[^a-z'\-]+/).filter((w) => w.length > 1).forEach((w) => s.add(w));
  for (const w of [...ACA_NOUNS, ...ACA_ADJS, ...ACA_VERBS]) add(w);
  for (const i of INSTITUTIONS) { add(i.name); add(i.learners); add(i.one); add(i.head); }
  for (const c of CLASSROOMS) { add(c.name); add(c.subj); c.terms.forEach(add); }
  for (const list of Object.values(COURSES)) for (const c of list) { add(c.title); c.lessons.forEach(add); c.terms.forEach(add); }
  ACADEMY_FIELDS.forEach(add);
  return s;
}
