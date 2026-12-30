// Real schools: every school of the Republic runs as a real, functioning school on a real curriculum.
//
//  - Military College (on the lines of a real military academy): a four-year, three-term Bachelor of Science with a
//    core of mathematics, sciences, engineering, humanities and social sciences, military science and leadership, and
//    physical education, plus a major.
//  - Naval Academy (on the lines of a real naval academy): a four-year, three-term STEM-heavy Bachelor of Science with
//    seamanship, navigation, naval engineering, weapons, naval architecture and marine leadership, plus a major.
//  - The Common Schools and High Schools: kindergarten to grade 12, real subjects by grade, promotion, the diploma.
//  - The Civilian University: bachelor's, master's (MPA), law (JD) and medicine (MD) tracks with real credit hours.
//
// Every course has a number, credit hours, prerequisites, the terms it is offered, a session-by-session syllabus,
// readings, problem sets, labs and examinations. Students enrol only in courses whose prerequisites they passed,
// earn credit hours, are graded on the 4.0 scale from attendance, study effort, aptitude and examinations, and stand
// on the Dean's List, in good standing, or on academic probation, with remediation and retakes. Graduation needs
// the core credits, the major credits and the minimum GPA (commissioning at the service academies needs graduation).
// Named citizens teach: each section has a faculty member, a room and a bell schedule; enrolled students attend.
//
// Transcripts are never stored whole. A student's record is a small packed array; their whole transcript (every
// course, grade, term) is replayed deterministically from the record's seed, course outcomes and the calendar, so
// an old save with no record gets the transcript its history implies and the save stays small.
//
// 100% offline: nothing here calls a model. Dialogue vocabulary is exported for the generative dialogue engine.
import { rng, hashStr, dateOf, bus } from '../util.js';

export const YEAR_LEN = 60, TERMS = 3, TERM_LEN = 20;   // the academy calendar (academylife.js): three terms a year
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ grading scale (4.0)
export const SCALE = [['A', 4.0, 93], ['A-', 3.7, 90], ['B+', 3.3, 87], ['B', 3.0, 83], ['B-', 2.7, 80], ['C+', 2.3, 77], ['C', 2.0, 73], ['C-', 1.7, 70], ['D+', 1.3, 67], ['D', 1.0, 60], ['F', 0, 0]];
export const letterOf = (p) => (SCALE.find((x) => p >= x[2]) || SCALE[SCALE.length - 1])[0];
export const pointsOf = (letter) => (SCALE.find((x) => x[0] === letter) || [null, 0])[1];
const PASS_MIN = 60;            // D is the lowest passing grade; F must be retaken (or remediated)
const LETTERS = SCALE.map((x) => x[0]);

// ------------------------------------------------------------------ curriculum catalogue
// course tuple: [code, title, credits, prereqs, dept, units(syllabus sessions), terms(lexicon), kind]
// kind: c class, l laboratory, p physical/military training
const MC = [   // Military College
  ['MATH 101', 'Calculus I', 4, [], 'math', ['Limits and continuity', 'The derivative as a rate of change', 'Differentiation rules: product, quotient, chain', 'Implicit differentiation and related rates', 'Extrema, the Mean Value Theorem and curve sketching', 'Optimisation and linear approximation', 'Antiderivatives and the definite integral', 'The Fundamental Theorem of Calculus and substitution'], ['limit', 'continuity', 'derivative', 'chain rule', 'related rates', 'Mean Value Theorem', 'critical point', 'concavity', 'antiderivative', 'definite integral', 'Fundamental Theorem of Calculus', 'u-substitution', 'Riemann sum']],
  ['MATH 102', 'Calculus II', 4, ['MATH 101'], 'math', ['Integration by parts', 'Trigonometric integrals and substitution', 'Partial fractions', 'Improper integrals', 'Sequences and series; convergence tests', 'Power series and Taylor series', 'Parametric equations and polar coordinates', 'Applications: arc length, volumes, work'], ['integration by parts', 'partial fractions', 'improper integral', 'sequence', 'geometric series', 'ratio test', 'integral test', 'power series', 'Taylor series', 'radius of convergence', 'polar coordinates', 'solids of revolution']],
  ['MATH 201', 'Calculus III', 4, ['MATH 102'], 'math', ['Vectors and the geometry of space', 'Vector-valued functions and motion in space', 'Partial derivatives and the gradient', 'Tangent planes and differentials', 'Lagrange multipliers', 'Double integrals and change of variables', 'Triple integrals in cylindrical and spherical coordinates', 'Vector fields, line integrals, Green, Stokes and the Divergence Theorem'], ['vector', 'dot product', 'cross product', 'partial derivative', 'gradient', 'directional derivative', 'Lagrange multiplier', 'double integral', 'Jacobian', 'curl', 'divergence', 'line integral', 'flux', "Stokes' theorem"]],
  ['MATH 206', 'Probability and Statistics', 3, ['MATH 102'], 'math', ['Descriptive statistics and data', 'Probability axioms and conditional probability', 'Bayes theorem', 'Discrete random variables and expectation', 'The binomial and Poisson distributions', 'The normal distribution and the Central Limit Theorem', 'Confidence intervals and hypothesis testing', 'Linear regression and correlation'], ['sample mean', 'standard deviation', 'conditional probability', 'Bayes theorem', 'random variable', 'expected value', 'variance', 'binomial distribution', 'Poisson distribution', 'normal distribution', 'Central Limit Theorem', 'confidence interval', 'p-value', 'null hypothesis', 'regression']],
  ['MATH 301', 'Differential Equations', 3, ['MATH 201'], 'math', ['First-order equations and direction fields', 'Separable equations and modelling', 'Linear first-order equations and integrating factors', 'Second-order linear equations with constant coefficients', 'Undetermined coefficients and variation of parameters', 'Mechanical vibrations and resonance', 'The Laplace transform', 'Systems of equations and numerical methods'], ['ordinary differential equation', 'separable equation', 'integrating factor', 'characteristic equation', 'particular solution', 'variation of parameters', 'damping', 'resonance', 'Laplace transform', 'phase plane', 'Euler method', 'initial value problem']],
  ['CHEM 101', 'General Chemistry', 4, [], 'sci', ['Atoms, isotopes and the periodic table', 'Stoichiometry and the mole', 'Chemical reactions and aqueous solutions', 'Thermochemistry and enthalpy', 'Electron configuration and periodicity', 'Chemical bonding and molecular geometry', 'Gases and intermolecular forces', 'Equilibrium, acids and bases; laboratory titrations'], ['mole', 'stoichiometry', 'limiting reactant', 'enthalpy', 'orbital', 'electronegativity', 'Lewis structure', 'VSEPR', 'ideal gas law', 'equilibrium constant', "Le Chatelier's principle", 'pH', 'titration', 'oxidation-reduction'], 'l'],
  ['PHYS 201', 'Physics I: Mechanics', 4, ['MATH 101'], 'sci', ['Kinematics in one and two dimensions', "Newton's laws of motion", 'Friction, drag and circular motion', 'Work and kinetic energy', 'Potential energy and conservation of energy', 'Momentum and collisions', 'Rotation, torque and angular momentum', 'Gravitation, oscillation and laboratory measurement'], ["Newton's second law", 'free-body diagram', 'friction coefficient', 'kinetic energy', 'potential energy', 'conservation of energy', 'momentum', 'impulse', 'elastic collision', 'torque', 'moment of inertia', 'angular momentum', 'simple harmonic motion', 'period']],
  ['PHYS 202', 'Physics II: Electricity, Magnetism and Optics', 4, ['PHYS 201', 'MATH 102'], 'sci', ['Electric charge and Coulomb\'s law', 'Electric fields and Gauss\'s law', 'Electric potential and capacitance', 'Current, resistance and circuits', 'Magnetic fields and forces', 'Electromagnetic induction and Faraday\'s law', 'Alternating current and electromagnetic waves', 'Reflection, refraction and lenses; laboratory circuits'], ["Coulomb's law", 'electric field', "Gauss's law", 'electric potential', 'capacitance', "Ohm's law", 'Kirchhoff rules', 'magnetic flux', "Faraday's law", "Lenz's law", 'inductance', 'index of refraction', 'focal length']],
  ['ENGR 101', 'Introduction to Engineering and Computing', 3, ['MATH 101'], 'engr', ['The engineering design process', 'Units, dimensions and estimation', 'Programming fundamentals: variables, loops, functions', 'Algorithms and data structures', 'Spreadsheets and computational modelling', 'Technical drawing and computer-aided design', 'Engineering ethics and safety', 'Design project presentations'], ['design process', 'dimensional analysis', 'algorithm', 'iteration', 'function', 'array', 'pseudocode', 'CAD', 'orthographic projection', 'tolerance', 'prototype', 'engineering ethics']],
  ['ENGR 210', 'Statics and Mechanics of Materials', 3, ['PHYS 201', 'MATH 201'], 'engr', ['Force systems and resultants', 'Equilibrium of rigid bodies', 'Trusses: method of joints and sections', 'Frames, machines and friction', 'Centroids and moments of inertia', 'Stress and strain; axial loading', 'Torsion and bending of beams', 'Shear and moment diagrams; buckling'], ['resultant', 'equilibrium', 'truss', 'method of joints', 'free-body diagram', 'centroid', 'normal stress', 'shear stress', "Hooke's law", 'Young modulus', 'bending moment', 'deflection', 'buckling']],
  ['ENGR 220', 'Thermodynamics and Fluid Systems', 3, ['PHYS 202', 'MATH 301'], 'engr', ['Properties of pure substances', 'The first law for closed systems', 'The first law for open systems and steady flow', 'The second law and entropy', 'Power and refrigeration cycles', 'Fluid properties and hydrostatics', 'Bernoulli equation and pipe flow', 'Pumps, turbines and heat exchangers'], ['internal energy', 'enthalpy', 'first law of thermodynamics', 'control volume', 'entropy', 'Carnot cycle', 'Rankine cycle', 'thermal efficiency', 'viscosity', 'Bernoulli equation', 'Reynolds number', 'head loss']],
  ['ENGL 101', 'Composition and Rhetoric', 3, [], 'hum', ['The writing process and thesis statements', 'Argument, claims and evidence', 'Rhetorical appeals: ethos, pathos, logos', 'Reading critically and summarising sources', 'Organisation, coherence and paragraphing', 'Research, citation and avoiding plagiarism', 'Revision, style and grammar', 'The researched argument essay'], ['thesis', 'claim', 'evidence', 'warrant', 'ethos', 'pathos', 'logos', 'counterargument', 'concession', 'citation', 'rhetoric', 'revision', 'diction', 'syntax']],
  ['ENGL 201', 'Literature', 3, ['ENGL 101'], 'hum', ['How to read a poem: speaker, tone, form', 'Figurative language and imagery', 'The short story: plot, character, point of view', 'The novel and narrative structure', 'Drama: tragedy and comedy on the stage', 'Epic, myth and the heroic tradition', 'War literature and the soldier\'s experience', 'Literary criticism and the analytical essay'], ['speaker', 'meter', 'iambic pentameter', 'metaphor', 'simile', 'irony', 'symbolism', 'protagonist', 'narrator', 'point of view', 'tragedy', 'catharsis', 'epic', 'motif', 'theme', 'close reading']],
  ['HIST 101', 'World History', 3, [], 'hum', ['Ancient civilisations and empires', 'Classical Greece and Rome', 'Medieval worlds and the Silk Roads', 'The Renaissance and Reformation', 'Exploration, encounter and empire', 'Revolutions: scientific, industrial, political', 'The world wars and total war', 'The Cold War and the contemporary world'], ['city-state', 'republic', 'feudalism', 'Silk Road', 'humanism', 'Reformation', 'mercantilism', 'Enlightenment', 'Industrial Revolution', 'nationalism', 'imperialism', 'total war', 'Cold War', 'decolonisation', 'primary source']],
  ['HIST 202', 'History of Military Art', 3, ['HIST 101'], 'hum', ['Ancient warfare: phalanx and legion', 'Medieval warfare and the rise of gunpowder', 'The wars of the age of revolution', 'Napoleon and operational art', 'The American Civil War and industrial war', 'The First World War: trenches and attrition', 'The Second World War: manoeuvre and combined arms', 'Limited wars and counterinsurgency'], ['phalanx', 'legion', 'gunpowder revolution', 'operational art', 'lines of communication', 'interior lines', 'attrition', 'manoeuvre', 'combined arms', 'logistics', 'centre of gravity', 'decisive battle', 'counterinsurgency', 'campaign analysis']],
  ['LAW 220', 'Constitutional and Military Law', 3, [], 'hum', ['The Constitution: structure and separation of powers', 'Federalism and the amendment process', 'Congress, the Executive and war powers', 'The judiciary and judicial review', 'Civil liberties: speech, religion, due process', 'Equal protection', 'Military justice and the law of armed conflict', 'Rules of engagement and command responsibility'], ['separation of powers', 'checks and balances', 'federalism', 'enumerated powers', 'war powers', 'judicial review', 'due process', 'equal protection', 'court-martial', 'Uniform Code of Military Justice', 'law of armed conflict', 'distinction', 'proportionality', 'rules of engagement', 'command responsibility']],
  ['ECON 201', 'Principles of Economics', 3, [], 'hum', ['Scarcity, choice and opportunity cost', 'Supply, demand and market equilibrium', 'Elasticity', 'Consumer and producer surplus', 'Production, costs and market structures', 'Market failures and externalities', 'Measuring national output and inflation', 'Fiscal and monetary policy, and the economics of defence'], ['opportunity cost', 'supply', 'demand', 'equilibrium price', 'elasticity', 'surplus', 'marginal cost', 'monopoly', 'externality', 'public good', 'gross domestic product', 'inflation', 'unemployment', 'fiscal policy', 'monetary policy']],
  ['PHIL 210', 'Philosophy and Ethical Reasoning', 3, [], 'hum', ['What is ethics? Moral reasoning and argument', 'Virtue ethics', 'Utilitarianism and consequences', 'Deontology and duty', 'Just war theory', 'Professional ethics and the officer', 'Moral courage and the ethics of command', 'Case studies in ethical decision'], ['virtue ethics', 'eudaimonia', 'utilitarianism', 'greatest happiness principle', 'categorical imperative', 'deontology', 'just war', 'jus ad bellum', 'jus in bello', 'moral courage', 'integrity', 'dilemma', 'ethical reasoning']],
  ['GEOG 205', 'Physical Geography and Terrain Analysis', 3, [], 'sci', ['Landforms and geomorphology', 'Climate, weather and terrain', 'Map projections, scale and grids', 'Contour lines and terrain relief', 'Terrain analysis: obstacles, avenues, key terrain', 'Remote sensing and geographic information systems', 'Hydrology, soils and trafficability', 'Terrain analysis practical exercise'], ['landform', 'erosion', 'contour interval', 'relief', 'grid reference', 'azimuth', 'key terrain', 'observation and fields of fire', 'cover and concealment', 'obstacles', 'avenues of approach', 'OAKOC', 'remote sensing', 'GIS', 'trafficability']],
  ['MIL 101', 'Introduction to the Profession of Arms', 2, [], 'mil', ['The profession of arms and the oath', 'Customs, courtesies and traditions', 'Ranks, organisation and the chain of command', 'The values of the service', 'Drill and ceremonies', 'The officer\'s role and responsibilities'], ['profession of arms', 'oath of office', 'chain of command', 'customs and courtesies', 'rank', 'drill', 'duty', 'honour', 'service'], 'p'],
  ['MIL 201', 'Small-Unit Tactics', 3, ['MIL 101'], 'mil', ['Principles of war and the levels of war', 'Offensive operations', 'Defensive operations', 'Patrolling and reconnaissance', 'The troop leading procedures', 'The operations order', 'Fire and movement; squad and platoon operations', 'Tactical decision exercise'], ['principles of war', 'objective', 'offensive', 'mass', 'economy of force', 'surprise', 'security', 'troop leading procedures', 'METT-TC', 'operations order', 'scheme of manoeuvre', 'fire and movement', 'reconnaissance', 'decisive point']],
  ['MIL 310', 'Logistics and Sustainment', 3, ['MIL 201'], 'mil', ['Logistics as a function of war', 'Classes of supply', 'Transportation and lines of communication', 'Maintenance and readiness', 'Medical support and evacuation', 'Planning sustainment for operations', 'Contracting and host-nation support', 'Logistics estimate and planning exercise'], ['sustainment', 'classes of supply', 'lines of communication', 'throughput', 'readiness rate', 'maintenance', 'medical evacuation', 'supply point', 'distribution', 'logistics estimate', 'operational reach', 'culminating point']],
  ['MIL 410', 'Command, Staff and Battle Planning', 3, ['MIL 310', 'MIL 201'], 'mil', ['The commander and the staff', 'The military decision-making process', 'Mission analysis', 'Course of action development', 'Course of action analysis and wargaming', 'Orders production and rehearsals', 'Mission command and commander\'s intent', 'Command post exercise'], ['staff', 'military decision-making process', 'mission analysis', 'specified task', 'implied task', "commander's intent", 'course of action', 'wargaming', 'decision matrix', 'operations order', 'rehearsal', 'mission command', 'synchronisation matrix']],
  ['LEAD 101', 'Foundations of Leadership', 2, [], 'mil', ['What leadership is', 'Self-awareness and character', 'Followership and team building', 'Communication and counselling', 'Motivation and morale', 'Leadership case studies'], ['leadership', 'character', 'followership', 'team cohesion', 'counselling', 'motivation', 'morale', 'trust', 'accountability']],
  ['LEAD 301', 'Military Leadership and Organisational Behaviour', 3, ['LEAD 101'], 'mil', ['Leadership theory', 'Personality, perception and judgement', 'Groups, teams and organisational culture', 'Power, influence and authority', 'Stress, resilience and combat leadership', 'Leading change in organisations', 'Ethical leadership and toxic leadership', 'Leader development and feedback'], ['trait theory', 'transformational leadership', 'situational leadership', 'perception', 'organisational culture', 'legitimate authority', 'referent power', 'resilience', 'groupthink', 'toxic leadership', 'leader development', 'after action review']],
  ['PE 101', 'Physical Education: Foundations', 1.5, [], 'pe', ['Physical fitness assessment', 'Strength and conditioning principles', 'Endurance training', 'Injury prevention', 'Combatives fundamentals', 'Swimming and survival'], ['fitness assessment', 'strength training', 'aerobic endurance', 'flexibility', 'combatives', 'water survival'], 'p'],
  ['PE 201', 'Physical Education: Lifetime Fitness', 1.5, ['PE 101'], 'pe', ['Training programme design', 'Nutrition and performance', 'Lifetime sports', 'Aquatics', 'Field fitness test preparation', 'Recovery and wellness'], ['periodisation', 'macronutrients', 'heart rate zones', 'lifetime fitness', 'aquatics', 'recovery'], 'p'],
  ['PE 301', 'Physical Education: Combatives and Conditioning', 1.5, ['PE 201'], 'pe', ['Advanced combatives', 'Functional conditioning', 'Obstacle and assault courses', 'Team competition', 'Leading unit fitness', 'Fitness test'], ['grappling', 'functional fitness', 'obstacle course', 'unit fitness', 'circuit training'], 'p'],
  ['LDR 401', 'Officership and the Profession', 3, ['LEAD 301'], 'mil', ['The officer as leader of character', 'The officer and the state', 'Command responsibility', 'Transition to officership', 'Case studies in officership'], ['officership', 'commission', 'command responsibility', 'civil-military relations', 'profession of arms']],
  ['IT 105', 'Introduction to Computing and Information Technology', 3, [], 'engr', ['Computer systems', 'Networks', 'Data and information', 'Cyber awareness', 'Computing laboratory'], ['hardware', 'operating system', 'network', 'database', 'cybersecurity', 'algorithm']],
  ['HIST 302', 'History of Military Art II', 3, ['HIST 202'], 'hum', ['The Second World War in detail', 'Coalition warfare', 'The Cold War and limited war', 'Revolutionary and irregular wars', 'Contemporary operations'], ['coalition warfare', 'limited war', 'containment', 'revolutionary war', 'operational art', 'campaign']],
  ['SS 210', 'International Relations for the Officer', 3, [], 'hum', ['States and sovereignty', 'Power and interests', 'Alliances', 'International law', 'Conflict and cooperation'], ['sovereignty', 'national interest', 'alliance', 'international law', 'balance of power']],
  ['ENGR 230', 'Electrical and Systems Fundamentals', 3, ['PHYS 202'], 'engr', ['Circuit elements', 'DC circuit analysis', 'AC circuits', 'Systems and signals', 'Laboratory'], ['resistor', 'impedance', 'phasor', 'transfer function', 'feedback']],
  ['CHEM 201', 'Chemistry of Materials and Energetics', 3, ['CHEM 101'], 'sci', ['Materials and bonding', 'Metals and corrosion', 'Polymers', 'Energetic materials', 'Laboratory'], ['corrosion', 'alloy', 'polymer', 'energetic material', 'combustion'], 'l'],
  ['LANG 201', 'Foreign Language', 3, [], 'hum', ['Foundations of a foreign language', 'Conversation', 'Reading', 'Military and diplomatic vocabulary', 'Culture'], ['grammar', 'vocabulary', 'conversation', 'culture']],
  ['PHIL 310', 'Ethics of War and Peace', 3, ['PHIL 210'], 'hum', ['Just war tradition', 'Conduct in war', 'Humanitarian law', 'Moral injury', 'Peace and reconciliation'], ['jus ad bellum', 'jus in bello', 'humanitarian law', 'moral injury', 'non-combatant immunity']],
  ['MS 350', 'Military Theory and Doctrine', 3, ['MIL 201'], 'mil', ['Classical theorists', 'Modern doctrine', 'Joint operations', 'Operational design', 'Doctrine case studies'], ['doctrine', 'joint operations', 'operational design', 'centre of gravity', 'lines of operation']],
];
const MC_CORE_SLOTS = [
  ['MATH 101', 'CHEM 101', 'ENGL 101', 'HIST 101', 'MIL 101', 'PE 101'],
  ['MATH 102', 'PHYS 201', 'ENGL 201', 'LAW 220', 'LEAD 101'],
  ['MATH 201', 'PHYS 202', 'ECON 201', 'ENGR 101', 'PE 201'],
  ['MATH 206', 'MATH 301', 'HIST 202', 'MIL 201', 'GEOG 205'],
  ['ENGR 210', 'PHIL 210', 'LEAD 301', 'MIL 310', 'PE 301'],
  ['ENGR 220', 'MIL 410', 'IT 105', 'CHEM 201', 'SS 210'],
];
const MC_MAJORS = {
  'Defense and Strategic Studies': [['SS 301', 'International Relations', 3, [], 'hum', ['Theories of international relations', 'Power, sovereignty and the state', 'Alliances and balance of power', 'Deterrence and coercion', 'International institutions', 'Case studies of conflict and cooperation'], ['realism', 'liberalism', 'constructivism', 'sovereignty', 'balance of power', 'alliance', 'deterrence', 'coercion', 'security dilemma', 'international institutions']], ['SS 302', 'Strategic Theory', 3, ['SS 301'], 'hum', ['Strategy and policy', 'Clausewitz: war and politics', 'Sun Tzu and indirect approach', 'Maritime and air power theory', 'Nuclear strategy', 'Strategy in limited war'], ['Clausewitz', 'fog of war', 'friction', 'centre of gravity', 'Sun Tzu', 'indirect approach', 'sea power', 'air power', 'nuclear deterrence', 'escalation', 'grand strategy']], ['SS 401', 'Defense Policy and Strategy', 3, ['SS 302'], 'hum', ['National security policy making', 'Defense planning and resources', 'Civil-military relations', 'Alliances and coalitions', 'Strategy documents and assessment', 'Capstone strategy exercise'], ['national security strategy', 'defense planning', 'force structure', 'civil-military relations', 'coalition', 'ends, ways and means', 'risk assessment']], ['SS 402', 'Insurgency, Terrorism and Irregular Warfare', 3, ['SS 302'], 'hum', ['The nature of irregular warfare', 'Insurgency and counterinsurgency', 'Terrorism: causes and responses', 'Intelligence in irregular war', 'Stabilisation and governance', 'Case studies'], ['insurgency', 'counterinsurgency', 'legitimacy', 'population-centric', 'terrorism', 'intelligence cycle', 'stabilisation']], ['SS 410', 'Strategic Studies Capstone', 3, ['SS 401'], 'hum', ['Capstone research design', 'Regional security analysis', 'Strategy formulation', 'War game', 'Capstone presentations', 'Peer review'], ['capstone', 'regional security', 'scenario', 'strategic assessment', 'policy recommendation']]],
  'Mechanical Engineering': [['ME 301', 'Dynamics', 3, ['ENGR 210', 'MATH 301'], 'engr', ['Kinematics of particles', 'Kinetics of particles: force and acceleration', 'Work and energy for particles', 'Impulse and momentum', 'Planar kinematics of rigid bodies', 'Planar kinetics of rigid bodies'], ['kinematics', 'kinetics', 'normal and tangential coordinates', 'work-energy principle', 'impulse-momentum', 'instantaneous centre', 'relative velocity']], ['ME 302', 'Mechanics of Materials II', 3, ['ENGR 210'], 'engr', ['Stress transformation and Mohr\'s circle', 'Strain transformation', 'Failure theories', 'Pressure vessels', 'Combined loading', 'Energy methods and columns'], ["Mohr's circle", 'principal stress', 'failure theory', 'von Mises', 'pressure vessel', 'combined loading', 'column']], ['ME 310', 'Thermodynamics II and Heat Transfer', 3, ['ENGR 220'], 'engr', ['Gas power cycles', 'Vapour cycles', 'Conduction', 'Convection', 'Radiation', 'Heat exchangers'], ['Otto cycle', 'Diesel cycle', 'Brayton cycle', 'conduction', 'Fourier law', 'convection', 'radiation', 'heat exchanger']], ['ME 320', 'Machine Design', 3, ['ME 302', 'ME 301'], 'engr', ['Design process and standards', 'Shafts and fatigue', 'Bearings', 'Gears', 'Fasteners and springs', 'Design project'], ['fatigue', 'stress concentration', 'endurance limit', 'bearing', 'gear ratio', 'factor of safety', 'fastener']], ['ME 410', 'Mechanical Engineering Capstone Design', 3, ['ME 320'], 'engr', ['Problem definition and requirements', 'Concept generation', 'Analysis and modelling', 'Prototyping', 'Testing and evaluation', 'Final design review'], ['requirements', 'concept generation', 'prototype', 'design review', 'verification', 'validation']]],
  'Political Science': [['PS 201', 'American Government and Politics', 3, [], 'hum', ['The founding and the Constitution', 'Congress', 'The presidency', 'The judiciary', 'Political parties and elections', 'Public opinion and the media'], ['founding', 'Congress', 'committee', 'presidency', 'judicial review', 'party system', 'election', 'public opinion', 'interest group']], ['PS 301', 'Comparative Politics', 3, ['PS 201'], 'hum', ['Comparing political systems', 'Democracies and democratisation', 'Authoritarian regimes', 'Political culture and institutions', 'Political economy', 'Case studies'], ['democracy', 'democratisation', 'authoritarian regime', 'parliament', 'political culture', 'state capacity']], ['PS 302', 'International Relations', 3, ['PS 201'], 'hum', ['Theories of international relations', 'Foreign policy decision making', 'International organisations', 'War and peace', 'Global political economy', 'Human rights'], ['realism', 'liberalism', 'foreign policy', 'United Nations', 'collective security', 'political economy', 'human rights']], ['PS 401', 'Public Policy Analysis', 3, ['PS 301'], 'hum', ['The policy process', 'Agenda setting', 'Policy analysis methods', 'Implementation', 'Evaluation', 'Policy memo project'], ['policy process', 'agenda setting', 'cost-benefit analysis', 'implementation', 'evaluation', 'stakeholders']], ['PS 410', 'Political Science Capstone Seminar', 3, ['PS 302'], 'hum', ['Research design', 'Literature review', 'Data and evidence', 'Analysis', 'Seminar presentations', 'Final paper'], ['research question', 'literature review', 'hypothesis', 'evidence', 'seminar']]],
  'Cyber and Systems Engineering': [['CY 201', 'Cyber Fundamentals', 3, ['ENGR 101'], 'engr', ['Computer organisation', 'Operating systems and processes', 'Networks and protocols', 'The CIA triad', 'Threats and vulnerabilities', 'Cyber lab'], ['CPU', 'process', 'TCP/IP', 'protocol', 'confidentiality', 'integrity', 'availability', 'vulnerability', 'malware', 'firewall']], ['CY 301', 'Network Security', 3, ['CY 201'], 'engr', ['Network architecture', 'Cryptography basics', 'Authentication and access control', 'Network defence and monitoring', 'Incident response', 'Network defence lab'], ['encryption', 'symmetric key', 'public key', 'hash function', 'authentication', 'access control', 'intrusion detection', 'incident response']], ['SE 301', 'Systems Engineering', 3, ['ENGR 101'], 'engr', ['Systems thinking and life cycle', 'Requirements analysis', 'Functional analysis and architecture', 'Trade studies', 'Integration and test', 'Risk management'], ['life cycle', 'requirements', 'functional decomposition', 'architecture', 'trade study', 'integration', 'verification', 'risk management']], ['CY 401', 'Cyber Operations and Policy', 3, ['CY 301'], 'engr', ['Cyber in conflict', 'Cyber policy and law', 'Critical infrastructure', 'Cyber strategy', 'Tabletop exercise', 'Policy brief'], ['cyber operations', 'critical infrastructure', 'attribution', 'cyber strategy', 'tabletop exercise']], ['SE 410', 'Systems Engineering Capstone', 3, ['SE 301', 'CY 301'], 'engr', ['Stakeholder needs', 'System requirements', 'Design', 'Integration', 'Test and evaluation', 'Final review'], ['stakeholder', 'system requirements review', 'design review', 'test plan', 'acceptance']]],
  'History': [['HI 301', 'Early American and Revolutionary History', 3, ['HIST 101'], 'hum', ['Colonial societies', 'Causes of the Revolution', 'The Revolutionary War', 'The Constitution', 'The early republic', 'Historiography'], ['colony', 'revolution', 'Continental Army', 'ratification', 'federalism', 'early republic', 'historiography']], ['HI 302', 'Modern European History', 3, ['HIST 101'], 'hum', ['The Enlightenment', 'The French Revolution', 'Industrialisation and nationalism', 'Imperialism', 'The world wars', 'Postwar Europe'], ['Enlightenment', 'French Revolution', 'nationalism', 'imperialism', 'total war', 'European integration']], ['HI 303', 'History of Modern Warfare', 3, ['HIST 202'], 'hum', ['Industrial warfare', 'Air and sea power', 'The Second World War', 'The Cold War', 'Decolonisation wars', 'Contemporary conflict'], ['industrial warfare', 'strategic bombing', 'amphibious warfare', 'Cold War', 'proxy war', 'asymmetric warfare']], ['HI 401', 'Historical Methods and Research', 3, ['HI 301'], 'hum', ['Primary and secondary sources', 'Archives and evidence', 'Historiography', 'Research design', 'Writing history', 'Research seminar'], ['primary source', 'secondary source', 'archive', 'historiography', 'citation', 'thesis']], ['HI 410', 'History Capstone Thesis', 3, ['HI 401'], 'hum', ['Thesis proposal', 'Source research', 'Drafting', 'Peer review', 'Revision', 'Thesis defence'], ['thesis proposal', 'archival research', 'draft', 'peer review', 'defence']]],
};

const NA = [   // Naval Academy
  ['MATH 111', 'Calculus I', 4, [], 'math', ['Limits and continuity', 'Derivatives and rates of change', 'Differentiation rules', 'Related rates and optimisation', 'The definite integral', 'The Fundamental Theorem of Calculus'], ['limit', 'derivative', 'chain rule', 'optimisation', 'definite integral', 'Fundamental Theorem of Calculus', 'Riemann sum']],
  ['MATH 112', 'Calculus II', 4, ['MATH 111'], 'math', ['Techniques of integration', 'Improper integrals', 'Sequences and series', 'Taylor series', 'Polar coordinates', 'Applications of integration'], ['integration by parts', 'partial fractions', 'series', 'Taylor series', 'radius of convergence', 'polar coordinates']],
  ['MATH 211', 'Calculus III and Vector Calculus', 4, ['MATH 112'], 'math', ['Vectors in space', 'Partial derivatives and gradients', 'Multiple integrals', 'Vector fields', 'Line and surface integrals', 'Green, Stokes and Divergence theorems'], ['vector', 'gradient', 'partial derivative', 'multiple integral', 'curl', 'divergence', 'flux', "Stokes' theorem"]],
  ['MATH 212', 'Differential Equations', 3, ['MATH 211'], 'math', ['First-order equations', 'Second-order linear equations', 'Laplace transforms', 'Systems of equations', 'Applications to ship motion and circuits', 'Numerical methods'], ['differential equation', 'integrating factor', 'characteristic equation', 'Laplace transform', 'damping', 'phase plane']],
  ['CHEM 100', 'General Chemistry', 4, [], 'sci', ['Atomic structure and the periodic table', 'Stoichiometry', 'Reactions in solution', 'Thermochemistry', 'Bonding and molecular structure', 'Gases and liquids', 'Equilibrium and acids and bases', 'Corrosion chemistry in the marine environment'], ['mole', 'stoichiometry', 'enthalpy', 'orbital', 'Lewis structure', 'equilibrium constant', 'pH', 'galvanic corrosion', 'cathodic protection']],
  ['PHYS 201', 'Naval Physics I: Mechanics', 4, ['MATH 111'], 'sci', ['Kinematics', "Newton's laws", 'Work and energy', 'Momentum', 'Rotation', 'Gravitation and orbits', 'Oscillations'], ["Newton's laws", 'free-body diagram', 'conservation of energy', 'momentum', 'torque', 'angular momentum', 'orbit', 'simple harmonic motion']],
  ['PHYS 202', 'Naval Physics II: Electricity, Magnetism and Waves', 4, ['PHYS 201', 'MATH 112'], 'sci', ['Electrostatics', 'Potential and capacitance', 'Circuits', 'Magnetism', 'Induction', 'Waves and sound', 'Sonar and underwater acoustics'], ['electric field', "Gauss's law", "Ohm's law", 'magnetic field', "Faraday's law", 'wavelength', 'frequency', 'sonar', 'decibel']],
  ['NS 101', 'Seamanship', 3, [], 'nav', ['Nautical terminology and shipboard organisation', 'Line handling, knots and deck equipment', 'Shiphandling fundamentals', 'Rules of the nautical road', 'Small boat operations', 'Anchoring and mooring', 'Seamanship practical afloat'], ['bow', 'stern', 'port', 'starboard', 'line', 'knot', 'bollard', 'helm', 'screw', 'rules of the road', 'stand-on vessel', 'give-way vessel', 'anchor', 'mooring', 'watch']],
  ['NS 201', 'Navigation I: Piloting and Electronic Navigation', 3, ['NS 101'], 'nav', ['Charts and chart projections', 'Position fixing and dead reckoning', 'Compasses, bearings and tides', 'Aids to navigation', 'Radar navigation', 'Satellite and electronic navigation', 'Voyage planning practical'], ['nautical chart', 'Mercator projection', 'dead reckoning', 'fix', 'bearing', 'variation', 'deviation', 'tide', 'buoy', 'radar', 'GPS', 'voyage plan']],
  ['NS 301', 'Navigation II: Celestial Navigation', 3, ['NS 201', 'MATH 211'], 'nav', ['The celestial sphere', 'Time and the nautical almanac', 'Sextant use and sight reduction', 'Latitude by meridian altitude', 'Lines of position', 'Celestial fixes', 'Celestial navigation practical'], ['celestial sphere', 'declination', 'hour angle', 'Greenwich hour angle', 'nautical almanac', 'sextant', 'sight reduction', 'altitude intercept', 'line of position', 'meridian altitude']],
  ['NAVE 204', 'Naval Engineering and Propulsion', 3, ['PHYS 202', 'MATH 212'], 'engr', ['Shipboard engineering organisation', 'Steam plants and boilers', 'Gas turbines', 'Diesel engines', 'Nuclear propulsion principles', 'Shafting, propellers and auxiliary systems', 'Damage control engineering', 'Engineering plant laboratory'], ['boiler', 'steam turbine', 'gas turbine', 'diesel engine', 'nuclear reactor', 'reduction gear', 'propeller', 'cavitation', 'auxiliary systems', 'damage control', 'engineering plant']],
  ['WEPS 301', 'Weapons Systems Engineering', 3, ['PHYS 202', 'MATH 212'], 'engr', ['Weapons system overview', 'Sensors and detection', 'Radar principles', 'Tracking and fire control', 'Guidance and control', 'Undersea weapons and sonar', 'Systems integration'], ['sensor', 'radar equation', 'detection range', 'tracking', 'fire control solution', 'guidance', 'proportional navigation', 'sonar', 'combat system integration']],
  ['EN 221', 'Electrical Engineering Fundamentals', 3, ['PHYS 202'], 'engr', ['Circuit elements and laws', 'Resistive circuit analysis', 'Capacitance and inductance', 'AC circuits and phasors', 'Power in AC circuits', 'Transformers and motors', 'Shipboard electrical distribution', 'Circuits laboratory'], ["Ohm's law", "Kirchhoff's laws", 'Thevenin equivalent', 'capacitance', 'inductance', 'impedance', 'phasor', 'power factor', 'transformer', 'three-phase power', 'switchboard']],
  ['NA 210', 'Naval Architecture I: Hydrostatics and Stability', 3, ['PHYS 201'], 'engr', ['Ship geometry and hull form', 'Buoyancy and displacement', 'Hydrostatic curves', 'Transverse stability and metacentric height', 'Trim and longitudinal stability', 'Damaged stability', 'Inclining experiment laboratory'], ['hull form', 'displacement', 'buoyancy', "Archimedes' principle", 'centre of buoyancy', 'metacentre', 'metacentric height', 'righting arm', 'trim', 'free surface effect', 'damaged stability']],
  ['NA 310', 'Naval Architecture II: Hydrodynamics and Resistance', 3, ['NA 210', 'MATH 212'], 'engr', ['Fluid properties and flow', 'Viscous resistance', 'Wave-making resistance', 'Model testing and scaling', 'Propulsion and propellers', 'Seakeeping and ship motions', 'Manoeuvring'], ['viscosity', 'Reynolds number', 'Froude number', 'frictional resistance', 'wave-making resistance', 'towing tank', 'propulsive efficiency', 'seakeeping', 'pitch', 'roll', 'heave', 'turning circle']],
  ['HE 101', 'Rhetoric and Introduction to Literature', 3, [], 'hum', ['Academic writing and argument', 'Rhetorical analysis', 'Poetry', 'Short fiction', 'Drama', 'Research writing'], ['thesis', 'rhetoric', 'ethos', 'pathos', 'logos', 'meter', 'irony', 'narrator', 'symbolism']],
  ['HH 104', 'American Naval History', 3, [], 'hum', ['Early navies and the age of sail', 'The birth of the Republic\'s navy', 'The age of fighting sail', 'Steam, ironclads and the Civil War', 'The rise of a modern fleet', 'The world wars at sea', 'The Cold War navy and today'], ['ship of the line', 'frigate', 'age of sail', 'blockade', 'ironclad', 'dreadnought', 'convoy', 'carrier aviation', 'amphibious assault', 'submarine warfare', 'sea control']],
  ['NL 110', 'Leadership and Human Behaviour', 3, [], 'mil', ['Foundations of leadership', 'Self and the followership role', 'Motivation', 'Communication', 'Teams', 'Leadership reflection'], ['leadership', 'followership', 'motivation', 'communication', 'team', 'trust']],
  ['NL 310', 'Ethics and Moral Reasoning for the Naval Leader', 3, ['NL 110', 'PHIL 210'], 'mil', ['Moral theories', 'The profession of arms at sea', 'Law of the sea and rules of engagement', 'Ethical dilemmas of command', 'Honour and accountability', 'Case studies'], ['moral theory', 'virtue', 'duty', 'law of the sea', 'rules of engagement', 'accountability', 'honour', 'dilemma']],
  ['PHIL 210', 'Moral Philosophy', 3, [], 'hum', ['Ethics and moral reasoning', 'Virtue ethics', 'Utilitarianism', 'Kantian ethics', 'Just war theory', 'Applied ethics'], ['virtue ethics', 'utilitarianism', 'categorical imperative', 'just war', 'moral reasoning', 'dilemma']],
  ['FP 130', 'American Government and Constitutional Development', 3, [], 'hum', ['The Constitution', 'Separation of powers', 'Congress and the presidency', 'Civil liberties', 'War powers', 'Civil-military relations'], ['Constitution', 'separation of powers', 'federalism', 'Congress', 'civil liberties', 'war powers', 'civil-military relations']],
  ['LW 310', 'Maritime and Military Law', 3, ['FP 130'], 'hum', ['Sources of maritime law', 'The law of the sea and maritime zones', 'Admiralty and jurisdiction', 'Military justice', 'Law of armed conflict at sea', 'Rules of engagement and maritime interception'], ['law of the sea', 'territorial sea', 'exclusive economic zone', 'high seas', 'innocent passage', 'admiralty', 'court-martial', 'law of armed conflict', 'visit, board, search and seizure']],
  ['NE 203', 'Principles of Naval Engineering and Ship Systems', 3, ['CHEM 100'], 'engr', ['Ship structures', 'Materials and corrosion', 'Piping and fluid systems', 'Electrical systems overview', 'Shipboard safety', 'Systems laboratory'], ['hull structure', 'frames', 'bulkhead', 'corrosion', 'piping system', 'ballast', 'shipboard safety']],
  ['PE 101', 'Physical Education: Swimming and Fitness', 1.5, [], 'pe', ['Swim qualification', 'Water survival', 'Fitness assessment', 'Conditioning', 'Combatives introduction'], ['swim qualification', 'water survival', 'drownproofing', 'fitness assessment', 'combatives'], 'p'],
  ['PE 201', 'Physical Education: Personal Conditioning', 1.5, ['PE 101'], 'pe', ['Strength training', 'Endurance', 'Sea survival skills', 'Combatives', 'Fitness test'], ['strength training', 'endurance', 'sea survival', 'life raft', 'combatives'], 'p'],
  ['EM 211', 'Statics and Dynamics for Naval Systems', 3, ['PHYS 201', 'MATH 211'], 'engr', ['Equilibrium', 'Trusses', 'Friction', 'Kinematics', 'Kinetics of particles and rigid bodies'], ['equilibrium', 'truss', 'friction', 'kinematics', 'kinetics', 'moment of inertia']],
  ['SM 210', 'Strength of Materials', 3, ['EM 211'], 'engr', ['Stress and strain', 'Axial loading', 'Torsion', 'Bending', 'Combined stresses'], ['stress', 'strain', 'torsion', 'bending moment', 'Mohr circle']],
  ['SP 211', 'Principles of Ship Performance', 3, ['NA 210'], 'engr', ['Hydrostatics review', 'Stability criteria', 'Resistance', 'Propulsion', 'Seakeeping'], ['stability', 'metacentric height', 'resistance', 'propulsion', 'seakeeping']],
  ['NN 302', 'Naval Weapons and Sensors Systems', 3, ['PHYS 202'], 'engr', ['Sensors', 'Radar', 'Sonar', 'Electronic warfare', 'Combat systems'], ['radar', 'sonar', 'electronic warfare', 'combat system', 'sensor fusion']],
  ['LDR 401', 'Leadership and Ethics Capstone', 3, ['NL 310'], 'mil', ['The division officer', 'Accountability', 'Ethical command', 'Leading sailors and Marines', 'Commissioning'], ['division officer', 'accountability', 'ethical command', 'commissioning', 'wardroom']],
  ['HE 201', 'Literature and the Sea', 3, ['HE 101'], 'hum', ['Sea narratives', 'Poetry of the sea', 'War literature', 'The officer in literature', 'Critical essays'], ['narrative', 'maritime literature', 'motif', 'hero', 'criticism']],
  ['LANG 201', 'Foreign Language', 3, [], 'hum', ['Foundations of a foreign language', 'Conversation', 'Reading', 'Maritime vocabulary', 'Culture'], ['grammar', 'vocabulary', 'conversation', 'culture']],
  ['NS 310', 'Shiphandling and Naval Operations', 3, ['NS 201'], 'nav', ['Shiphandling principles', 'Mooring and anchoring', 'Formation steaming', 'Replenishment at sea', 'Bridge watchstanding'], ['shiphandling', 'pivot point', 'formation', 'replenishment at sea', 'officer of the deck', 'bridge watch'], 'l'],
  ['NS 410', 'Naval Operations and Tactics', 3, ['NS 310'], 'nav', ['Fleet operations', 'Anti-surface and anti-submarine warfare', 'Air defence', 'Amphibious operations', 'Tactical decision exercise'], ['fleet operations', 'anti-submarine warfare', 'air defence', 'amphibious operations', 'tactical picture']],
  ['HH 304', 'Naval History and Heritage', 3, ['HH 104'], 'hum', ['Heritage and tradition', 'Naval leadership in history', 'Fleet actions analysed', 'The modern navy', 'Heritage project'], ['heritage', 'tradition', 'naval leadership', 'fleet action']],
];
const NA_CORE_SLOTS = [
  ['MATH 111', 'CHEM 100', 'HE 101', 'NS 101', 'PE 101'],
  ['MATH 112', 'PHYS 201', 'HH 104', 'NL 110'],
  ['MATH 211', 'PHYS 202', 'NS 201', 'FP 130'],
  ['MATH 212', 'EN 221', 'NE 203', 'PHIL 210', 'PE 201'],
  ['NS 301', 'NAVE 204', 'NA 210', 'LW 310'],
  ['WEPS 301', 'NA 310', 'NL 310'],
];
const NA_MAJORS = {
  'Naval Architecture': [['NA 320', 'Ship Structures', 3, ['NA 210'], 'engr', ['Structural loads on hulls', 'Beams and plating', 'Hull girder strength', 'Failure modes', 'Structural design'], ['hull girder', 'bending moment', 'plating', 'buckling', 'fatigue', 'scantlings']], ['NA 330', 'Ship Design', 3, ['NA 310'], 'engr', ['Design spiral', 'Mission requirements', 'Weight estimation', 'Hull form selection', 'General arrangement'], ['design spiral', 'requirements', 'lightship weight', 'hull form', 'general arrangement']], ['NA 430', 'Ship Production and Capstone Design', 3, ['NA 330', 'NA 320'], 'engr', ['Shipbuilding processes', 'Preliminary design', 'Stability and strength checks', 'Design evaluation', 'Final design presentation'], ['shipbuilding', 'preliminary design', 'stability check', 'design review', 'capstone']], ['NA 440', 'Resistance and Propulsion Laboratory', 3, ['NA 310'], 'engr', ['Towing tank methods', 'Resistance measurement', 'Propeller open water tests', 'Self-propulsion tests', 'Data analysis'], ['towing tank', 'resistance coefficient', 'open water test', 'wake fraction', 'thrust deduction'], 'l']],
  'Ocean Engineering': [['OE 301', 'Oceanography', 3, ['PHYS 202'], 'sci', ['Ocean basins and bathymetry', 'Seawater properties', 'Currents and circulation', 'Waves and tides', 'Ocean acoustics'], ['bathymetry', 'salinity', 'thermocline', 'Coriolis effect', 'currents', 'tides', 'sound speed profile', 'SOFAR channel']], ['OE 310', 'Ocean Wave Mechanics', 3, ['OE 301', 'MATH 212'], 'engr', ['Linear wave theory', 'Wave spectra', 'Wave forces', 'Coastal processes', 'Wave measurement'], ['linear wave theory', 'wave height', 'wave period', 'spectrum', 'shoaling', 'wave force']], ['OE 320', 'Underwater Acoustics and Sonar Systems', 3, ['OE 301'], 'engr', ['Sound propagation', 'Sonar equation', 'Transducers', 'Noise', 'Sonar systems'], ['propagation loss', 'sonar equation', 'transducer', 'ambient noise', 'reverberation']], ['OE 430', 'Ocean Engineering Design', 3, ['OE 310'], 'engr', ['Ocean structures', 'Mooring design', 'Design of ocean systems', 'Testing', 'Final presentation'], ['offshore structure', 'mooring', 'fatigue', 'design', 'capstone']]],
  'Aerospace and Weapons Engineering': [['AE 301', 'Aerodynamics', 3, ['NA 310'], 'engr', ['Fluid dynamics review', 'Airfoils and lift', 'Drag', 'Compressible flow', 'Aircraft performance'], ['airfoil', 'lift', 'drag', 'angle of attack', 'Mach number', 'stall']], ['AE 310', 'Flight Mechanics and Aircraft Performance', 3, ['AE 301'], 'engr', ['Equations of motion', 'Performance', 'Stability and control', 'Aircraft structures', 'Simulation'], ['lift-to-drag ratio', 'range', 'endurance', 'static stability', 'control surfaces']], ['WEPS 401', 'Weapons Guidance and Control', 3, ['WEPS 301', 'AE 301'], 'engr', ['Guidance laws', 'Control systems', 'Sensors and seekers', 'Autopilots', 'Simulation laboratory'], ['guidance law', 'proportional navigation', 'feedback control', 'seeker', 'autopilot', 'transfer function']], ['AE 430', 'Aerospace and Weapons Capstone', 3, ['AE 310', 'WEPS 401'], 'engr', ['System requirements', 'Concept design', 'Analysis', 'Testing', 'Design review'], ['requirements', 'concept design', 'analysis', 'test', 'design review']]],
  'Quantitative Economics': [['FE 210', 'Principles of Economics', 3, [], 'hum', ['Supply and demand', 'Elasticity', 'Market structures', 'Macroeconomic measurement', 'Fiscal and monetary policy'], ['supply', 'demand', 'elasticity', 'marginal cost', 'GDP', 'inflation', 'fiscal policy', 'monetary policy']], ['FE 301', 'Microeconomic Theory', 3, ['FE 210', 'MATH 211'], 'hum', ['Consumer theory', 'Production and costs', 'Perfect competition', 'Monopoly and oligopoly', 'Game theory'], ['utility', 'indifference curve', 'marginal rate of substitution', 'production function', 'perfect competition', 'oligopoly', 'Nash equilibrium']], ['FE 302', 'Macroeconomic Theory', 3, ['FE 210'], 'hum', ['National income', 'The IS-LM model', 'Aggregate demand and supply', 'Growth', 'Open economy macroeconomics'], ['national income', 'IS-LM', 'aggregate demand', 'Phillips curve', 'economic growth', 'exchange rate']], ['FE 310', 'Econometrics', 3, ['FE 210', 'MATH 212'], 'hum', ['Regression review', 'Multiple regression', 'Inference', 'Violations of assumptions', 'Applied project'], ['regression', 'ordinary least squares', 'standard error', 'heteroskedasticity', 'multicollinearity', 'dummy variable']], ['FE 420', 'Economics Capstone', 3, ['FE 301', 'FE 310'], 'hum', ['Research question', 'Data', 'Analysis', 'Paper', 'Presentation'], ['research question', 'data set', 'econometric analysis', 'policy implication']]],
  'Political Science and Maritime Strategy': [['FP 210', 'International Relations', 3, ['FP 130'], 'hum', ['Theories of international relations', 'Foreign policy', 'International organisations', 'Conflict', 'Cooperation'], ['realism', 'liberalism', 'foreign policy', 'international organisation', 'alliance']], ['FP 320', 'Sea Power and Maritime Strategy', 3, ['FP 210', 'HH 104'], 'hum', ['Classical sea power theory', 'Command of the sea', 'Sea control and sea denial', 'Power projection', 'Maritime strategy today'], ['sea power', 'Mahan', 'command of the sea', 'sea control', 'sea denial', 'power projection', 'maritime strategy', 'chokepoint']], ['FP 330', 'Comparative Politics', 3, ['FP 210'], 'hum', ['Political systems', 'Democracies', 'Authoritarian regimes', 'Political culture', 'Case studies'], ['democracy', 'authoritarianism', 'institutions', 'political culture']], ['FP 430', 'Strategy and Policy Capstone', 3, ['FP 320'], 'hum', ['Strategic assessment', 'Policy analysis', 'War game', 'Strategy paper', 'Presentation'], ['strategic assessment', 'policy analysis', 'war game', 'strategy']]],
};

// ------------------------------------------------------------------ K-12: subject lines by grade (kindergarten = 0)
const K12_LINES = {
  ela: { name: 'English Language Arts', dept: 'hum', by: {
    0: ['Letters, sounds and stories', ['letter', 'sound', 'rhyme', 'story', 'picture book']],
    1: ['Reading, phonics and sentences', ['phonics', 'sight word', 'sentence', 'capital letter', 'period']],
    2: ['Reading fluency and writing', ['fluency', 'paragraph', 'noun', 'verb', 'main idea']],
    3: ['Reading comprehension and paragraphs', ['comprehension', 'paragraph', 'adjective', 'setting', 'character']],
    4: ['Literature and composition', ['theme', 'summarise', 'plot', 'prefix', 'suffix']],
    5: ['Literature, grammar and research', ['figurative language', 'genre', 'research', 'citation', 'point of view']],
    6: ['Literature and writing workshop', ['theme', 'metaphor', 'narrative', 'argument', 'revision']],
    7: ['Literature, rhetoric and argument', ['rhetoric', 'claim', 'evidence', 'irony', 'tone']],
    8: ['Literature and argumentative writing', ['symbolism', 'thesis', 'counterargument', 'analysis', 'citation']],
    9: ['English 9: Literature and Composition', ['short story', 'epic', 'theme', 'thesis', 'literary analysis']],
    10: ['English 10: World Literature', ['world literature', 'motif', 'allegory', 'rhetoric', 'research paper']],
    11: ['English 11: National Literature', ['national literature', 'historical context', 'close reading', 'argument', 'rhetoric']],
    12: ['English 12: British and Modern Literature', ['tragedy', 'modernism', 'satire', 'critical essay', 'synthesis']],
  } },
  math: { name: 'Mathematics', dept: 'math', by: {
    0: ['Counting, shapes and patterns', ['count', 'number', 'shape', 'pattern', 'more and less']],
    1: ['Addition and subtraction to 20', ['addition', 'subtraction', 'place value', 'number line']],
    2: ['Place value to 1,000 and measurement', ['place value', 'regrouping', 'measurement', 'bar graph']],
    3: ['Multiplication and division', ['multiplication', 'division', 'array', 'fraction', 'perimeter']],
    4: ['Multi-digit arithmetic and fractions', ['multi-digit multiplication', 'long division', 'equivalent fractions', 'decimals', 'area']],
    5: ['Fractions, decimals and volume', ['fraction operations', 'decimals', 'volume', 'coordinate plane']],
    6: ['Ratios, rates and expressions', ['ratio', 'rate', 'unit rate', 'percent', 'expression', 'integer']],
    7: ['Proportional relationships and equations', ['proportion', 'percent change', 'equation', 'inequality', 'probability']],
    8: ['Pre-Algebra and linear functions', ['linear equation', 'slope', 'function', 'Pythagorean theorem', 'scientific notation']],
    9: ['Algebra I', ['variable', 'linear equation', 'slope-intercept form', 'system of equations', 'quadratic', 'factoring', 'function']],
    10: ['Geometry', ['proof', 'congruent triangles', 'similar triangles', 'Pythagorean theorem', 'circle', 'area', 'volume', 'transformation']],
    11: ['Algebra II', ['polynomial', 'rational expression', 'exponential function', 'logarithm', 'complex number', 'sequence']],
    12: ['Precalculus', ['function', 'trigonometric function', 'unit circle', 'logarithm', 'limit', 'vector']],
  } },
  sci: { name: 'Science', dept: 'sci', by: {
    0: ['Exploring the natural world', ['plant', 'animal', 'weather', 'senses', 'observe']],
    1: ['Plants, animals and weather', ['habitat', 'life cycle', 'season', 'weather']],
    2: ['Matter, plants and the earth', ['solid', 'liquid', 'gas', 'habitat', 'rock']],
    3: ['Life cycles, forces and weather', ['life cycle', 'force', 'motion', 'weather', 'adaptation']],
    4: ['Earth science and energy', ['energy', 'electricity', 'erosion', 'fossil', 'ecosystem']],
    5: ['Matter, ecosystems and earth systems', ['matter', 'mixture', 'ecosystem', 'food web', 'water cycle']],
    6: ['Earth and Space Science', ['solar system', 'plate tectonics', 'rock cycle', 'weather', 'climate']],
    7: ['Life Science', ['cell', 'organism', 'genetics', 'ecosystem', 'evolution']],
    8: ['Physical Science', ['atom', 'element', 'force', "Newton's laws", 'energy', 'wave']],
    9: ['Biology', ['cell', 'DNA', 'photosynthesis', 'cellular respiration', 'genetics', 'evolution', 'ecosystem']],
    10: ['Chemistry', ['atom', 'periodic table', 'mole', 'chemical bond', 'reaction', 'stoichiometry', 'acid', 'base']],
    11: ['Physics', ['motion', 'force', "Newton's laws", 'energy', 'momentum', 'wave', 'electricity']],
    12: ['Environmental Science or Anatomy and Physiology', ['ecosystem', 'biodiversity', 'climate', 'sustainability', 'organ system', 'homeostasis']],
  } },
  soc: { name: 'Social Studies and History', dept: 'hum', by: {
    0: ['Family, community and rules', ['family', 'community', 'rule', 'helper', 'map']],
    1: ['Communities near and far', ['community', 'neighbourhood', 'map', 'tradition']],
    2: ['Communities and geography', ['geography', 'continent', 'community', 'citizen']],
    3: ['Communities and regions', ['region', 'map', 'government', 'economy']],
    4: ['State history and geography', ['state', 'region', 'history', 'government']],
    5: ['National history: early settlement to the founding', ['colony', 'revolution', 'founding', 'Constitution']],
    6: ['World History: ancient civilisations', ['civilisation', 'river valley', 'empire', 'trade']],
    7: ['World History: medieval to modern', ['medieval', 'Renaissance', 'exploration', 'revolution', 'industrialisation']],
    8: ['National History and Civics', ['revolution', 'Constitution', 'Civil War', 'civil rights', 'civics']],
    9: ['World History', ['empire', 'revolution', 'imperialism', 'world war', 'Cold War', 'globalisation']],
    10: ['National History', ['founding', 'Constitution', 'expansion', 'Civil War', 'Reconstruction', 'industrialisation', 'civil rights']],
    11: ['Civics and Government', ['Constitution', 'separation of powers', 'federalism', 'Bill of Rights', 'Congress', 'elections', 'citizenship', 'civic duty']],
    12: ['Economics and Government', ['scarcity', 'supply', 'demand', 'market', 'inflation', 'budget', 'public policy', 'civic participation']],
  } },
  pe: { name: 'Physical Education and Health', dept: 'pe', by: Object.fromEntries(Array.from({ length: 13 }, (_, g) => [g, [g < 6 ? 'Movement, games and health' : 'Fitness, team sports and health', ['fitness', 'teamwork', 'coordination', 'health', 'nutrition']]])) },
  art: { name: 'Arts and Music', dept: 'hum', by: Object.fromEntries(Array.from({ length: 13 }, (_, g) => [g, [g < 6 ? 'Art, music and performance' : g < 9 ? 'Visual arts and music' : 'Fine arts elective', ['colour', 'rhythm', 'melody', 'composition', 'performance']]])) },
};
const K12_SUBJECTS = ['ela', 'math', 'sci', 'soc', 'pe', 'art'];
const gradeName = (g) => (g === 0 ? 'Kindergarten' : 'Grade ' + g);
const k12Level = (g) => (g <= 5 ? 'Elementary' : g <= 8 ? 'Middle School' : 'High School');

// ------------------------------------------------------------------ Civilian University
const CU = [
  ['ENG 101', 'College Composition', 4, [], 'hum', ['Academic argument', 'Rhetorical analysis', 'Working with sources', 'Research essay', 'Revision'], ['thesis', 'rhetoric', 'evidence', 'citation', 'revision']],
  ['ENG 210', 'Introduction to Literature', 4, ['ENG 101'], 'hum', ['Poetry', 'Fiction', 'Drama', 'Literary analysis'], ['meter', 'narrator', 'irony', 'theme']],
  ['MATH 101', 'College Algebra', 4, [], 'math', ['Linear equations', 'Functions', 'Polynomials', 'Exponentials and logarithms'], ['function', 'slope', 'polynomial', 'logarithm']],
  ['MATH 110', 'Finite Mathematics', 4, ['MATH 101'], 'math', ['Linear systems', 'Matrices', 'Linear programming', 'Probability'], ['matrix', 'linear system', 'linear programming', 'probability']],
  ['MATH 151', 'Calculus I', 4, ['MATH 101'], 'math', ['Limits', 'Derivatives', 'Applications of derivatives', 'Integrals'], ['limit', 'derivative', 'optimisation', 'integral']],
  ['MATH 152', 'Calculus II', 4, ['MATH 151'], 'math', ['Techniques of integration', 'Series', 'Taylor series', 'Parametric equations'], ['integration by parts', 'series', 'Taylor series']],
  ['MATH 220', 'Statistics', 4, ['MATH 101'], 'math', ['Descriptive statistics', 'Probability', 'Sampling distributions', 'Inference', 'Regression'], ['mean', 'standard deviation', 'probability', 'confidence interval', 'hypothesis test', 'regression']],
  ['MATH 230', 'Discrete Mathematics', 4, ['MATH 101'], 'math', ['Logic', 'Sets', 'Proof techniques', 'Induction', 'Graphs'], ['proposition', 'set', 'proof', 'induction', 'graph theory']],
  ['HIST 110', 'World History', 4, [], 'hum', ['Ancient worlds', 'Medieval and early modern', 'Revolutions', 'The twentieth century'], ['empire', 'revolution', 'industrialisation', 'world war']],
  ['HIST 210', 'National History', 4, [], 'hum', ['Founding', 'Civil War and Reconstruction', 'Industrialisation and reform', 'Modern era'], ['founding', 'Constitution', 'Civil War', 'Reconstruction', 'civil rights']],
  ['POLS 101', 'Introduction to Government', 4, [], 'hum', ['The Constitution', 'Congress', 'The executive', 'Courts', 'Elections'], ['Constitution', 'separation of powers', 'Congress', 'federalism', 'election']],
  ['POLS 220', 'Public Policy', 4, ['POLS 101'], 'hum', ['Policy process', 'Agenda setting', 'Implementation', 'Evaluation'], ['policy process', 'agenda setting', 'implementation', 'evaluation']],
  ['ECON 201', 'Principles of Microeconomics', 4, [], 'hum', ['Supply and demand', 'Elasticity', 'Firms and costs', 'Market structures'], ['supply', 'demand', 'elasticity', 'marginal cost', 'monopoly']],
  ['ECON 202', 'Principles of Macroeconomics', 4, ['ECON 201'], 'hum', ['GDP', 'Inflation and unemployment', 'Fiscal policy', 'Monetary policy'], ['GDP', 'inflation', 'unemployment', 'fiscal policy', 'monetary policy']],
  ['ECON 301', 'Intermediate Microeconomics', 4, ['ECON 201', 'MATH 151'], 'hum', ['Consumer theory', 'Production', 'Competition', 'Market power'], ['utility', 'indifference curve', 'production function', 'market power']],
  ['BIOL 101', 'General Biology I', 4, [], 'sci', ['Chemistry of life', 'Cells', 'Metabolism', 'Genetics'], ['cell', 'enzyme', 'metabolism', 'DNA', 'genetics'], 'l'],
  ['BIOL 102', 'General Biology II', 4, ['BIOL 101'], 'sci', ['Evolution', 'Diversity of life', 'Physiology', 'Ecology'], ['evolution', 'natural selection', 'physiology', 'ecology'], 'l'],
  ['CHEM 101', 'General Chemistry I', 4, ['MATH 101'], 'sci', ['Atoms', 'Stoichiometry', 'Reactions', 'Bonding'], ['mole', 'stoichiometry', 'reaction', 'Lewis structure'], 'l'],
  ['CHEM 102', 'General Chemistry II', 4, ['CHEM 101'], 'sci', ['Solutions', 'Kinetics', 'Equilibrium', 'Acids and bases'], ['kinetics', 'equilibrium', 'pH', 'buffer'], 'l'],
  ['PHYS 201', 'College Physics I', 4, ['MATH 151'], 'sci', ['Kinematics', 'Forces', 'Energy', 'Momentum'], ["Newton's laws", 'energy', 'momentum'], 'l'],
  ['PHYS 202', 'College Physics II', 4, ['PHYS 201'], 'sci', ['Electricity', 'Magnetism', 'Waves', 'Optics'], ['electric field', 'circuit', 'magnetism', 'optics'], 'l'],
  ['CS 101', 'Introduction to Computer Science', 4, [], 'engr', ['Problem solving', 'Variables and control flow', 'Functions', 'Data structures'], ['algorithm', 'variable', 'loop', 'function', 'array']],
  ['CS 201', 'Data Structures', 4, ['CS 101', 'MATH 230'], 'engr', ['Lists and stacks', 'Trees', 'Hash tables', 'Sorting', 'Complexity'], ['linked list', 'stack', 'queue', 'binary tree', 'hash table', 'sorting', 'Big O']],
  ['CS 301', 'Algorithms', 4, ['CS 201'], 'engr', ['Algorithm analysis', 'Divide and conquer', 'Greedy algorithms', 'Dynamic programming', 'Graph algorithms'], ['complexity', 'divide and conquer', 'greedy algorithm', 'dynamic programming', 'shortest path', 'NP-complete']],
  ['CS 310', 'Operating Systems', 4, ['CS 201'], 'engr', ['Processes and threads', 'Scheduling', 'Synchronisation', 'Memory', 'File systems'], ['process', 'thread', 'scheduling', 'deadlock', 'virtual memory', 'file system']],
  ['CS 350', 'Databases', 4, ['CS 201'], 'engr', ['Relational model', 'SQL', 'Normalisation', 'Transactions', 'Indexes'], ['relational model', 'SQL', 'normalisation', 'transaction', 'index', 'join']],
  ['CS 410', 'Software Engineering Capstone', 4, ['CS 301'], 'engr', ['Requirements', 'Design', 'Implementation', 'Testing', 'Delivery'], ['requirements', 'design pattern', 'testing', 'version control', 'deployment']],
  ['PADM 200', 'Introduction to Public Administration', 4, ['POLS 101'], 'hum', ['The field of public administration', 'Bureaucracy', 'Public management', 'Ethics in public service'], ['public administration', 'bureaucracy', 'public management', 'accountability', 'ethics']],
  ['PADM 301', 'Public Budgeting and Finance', 4, ['PADM 200', 'ECON 201'], 'hum', ['The budget process', 'Revenue', 'Expenditure analysis', 'Auditing'], ['budget process', 'appropriation', 'revenue', 'audit', 'fiscal year']],
  ['PADM 310', 'Organisational Theory', 4, ['PADM 200'], 'hum', ['Classical organisation theory', 'Human relations', 'Organisational culture', 'Leadership'], ['bureaucracy', 'hierarchy', 'organisational culture', 'leadership']],
  ['PADM 320', 'Public Human Resources Management', 4, ['PADM 200'], 'hum', ['Merit systems', 'Recruitment', 'Performance appraisal', 'Labour relations'], ['merit system', 'recruitment', 'performance appraisal', 'collective bargaining']],
  ['PADM 410', 'Policy Analysis and Program Evaluation', 4, ['PADM 200', 'MATH 220'], 'hum', ['Problem definition', 'Alternatives', 'Evaluation design', 'Policy memo'], ['problem definition', 'alternatives', 'evaluation design', 'cost-benefit', 'policy memo']],
  ['PADM 610', 'MPA: Public Management and Leadership', 4, [], 'hum', ['Public leadership', 'Managing public organisations', 'Strategic management', 'Ethics'], ['public leadership', 'strategic management', 'performance management', 'ethics']],
  ['PADM 620', 'MPA: Research Methods', 4, [], 'hum', ['Research design', 'Quantitative methods', 'Qualitative methods', 'Applied research'], ['research design', 'sampling', 'survey', 'interview', 'validity']],
  ['PADM 630', 'MPA: Public Budgeting', 4, ['PADM 610'], 'hum', ['Budget theory', 'Capital budgeting', 'Debt', 'Financial management'], ['capital budget', 'municipal bond', 'debt service', 'financial management']],
  ['PADM 640', 'MPA: Policy Analysis', 4, ['PADM 620'], 'hum', ['Policy problems', 'Analysis methods', 'Stakeholder analysis', 'Recommendations'], ['stakeholder', 'criteria', 'trade-off', 'recommendation']],
  ['PADM 690', 'MPA Capstone', 4, ['PADM 630', 'PADM 640'], 'hum', ['Capstone proposal', 'Research', 'Analysis', 'Defence'], ['capstone', 'client project', 'defence']],
  ['LAW 101', 'Introduction to Law and Legal Reasoning', 4, ['ENG 101'], 'hum', ['Sources of law', 'Reading cases', 'Legal reasoning', 'Briefing'], ['precedent', 'statute', 'case brief', 'holding', 'legal reasoning']],
  ['LAW 501', 'Civil Procedure', 4, [], 'hum', ['Jurisdiction', 'Pleadings', 'Discovery', 'Motions and trial'], ['jurisdiction', 'pleading', 'discovery', 'summary judgment', 'venue']],
  ['LAW 502', 'Contracts', 4, [], 'hum', ['Formation', 'Consideration', 'Defences', 'Breach and remedies'], ['offer', 'acceptance', 'consideration', 'breach', 'damages', 'specific performance']],
  ['LAW 503', 'Torts', 4, [], 'hum', ['Intentional torts', 'Negligence', 'Causation', 'Strict liability'], ['negligence', 'duty of care', 'breach', 'causation', 'damages', 'strict liability']],
  ['LAW 504', 'Criminal Law', 4, [], 'hum', ['Elements of crimes', 'Homicide', 'Defences', 'Inchoate crimes'], ['actus reus', 'mens rea', 'homicide', 'self-defence', 'attempt']],
  ['LAW 505', 'Constitutional Law', 4, [], 'hum', ['Judicial review', 'Federal powers', 'Separation of powers', 'Individual rights'], ['judicial review', 'commerce power', 'separation of powers', 'due process', 'equal protection']],
  ['LAW 506', 'Property', 4, [], 'hum', ['Estates in land', 'Future interests', 'Landlord and tenant', 'Land transactions'], ['fee simple', 'easement', 'lease', 'adverse possession', 'deed']],
  ['LAW 601', 'Evidence', 4, ['LAW 501'], 'hum', ['Relevance', 'Hearsay', 'Witnesses', 'Privileges'], ['relevance', 'hearsay', 'witness', 'privilege', 'authentication']],
  ['LAW 610', 'Legal Writing and Advocacy', 4, ['LAW 502'], 'hum', ['Legal memoranda', 'Briefs', 'Oral argument', 'Moot court'], ['memorandum', 'brief', 'oral argument', 'moot court', 'citation']],
  ['LAW 701', 'Administrative Law', 4, ['LAW 505'], 'hum', ['Agencies', 'Rulemaking', 'Adjudication', 'Judicial review'], ['agency', 'rulemaking', 'adjudication', 'judicial review', 'deference']],
  ['MED 401', 'Human Anatomy', 4, ['BIOL 102'], 'sci', ['Musculoskeletal system', 'Nervous system', 'Cardiovascular system', 'Visceral systems'], ['musculoskeletal', 'innervation', 'cardiovascular', 'viscera', 'dissection'], 'l'],
  ['MED 501', 'Human Physiology', 4, ['MED 401'], 'sci', ['Cell physiology', 'Neurophysiology', 'Cardiovascular physiology', 'Renal and respiratory physiology'], ['membrane potential', 'action potential', 'cardiac output', 'glomerular filtration', 'gas exchange']],
  ['MED 601', 'Foundations of Medicine: Biochemistry and Genetics', 4, ['CHEM 102', 'BIOL 102'], 'sci', ['Biomolecules', 'Enzymes', 'Metabolism', 'Molecular genetics'], ['protein', 'enzyme kinetics', 'metabolism', 'gene expression', 'mutation']],
  ['MED 602', 'Foundations of Medicine: Pathology and Pharmacology', 4, ['MED 501'], 'sci', ['Cell injury', 'Inflammation', 'Neoplasia', 'Pharmacokinetics and pharmacodynamics'], ['cell injury', 'inflammation', 'neoplasia', 'pharmacokinetics', 'pharmacodynamics', 'receptor']],
  ['MED 701', 'Clinical Medicine: Internal Medicine Clerkship', 6, ['MED 602'], 'sci', ['History and physical examination', 'Diagnosis', 'Inpatient care', 'Case presentations'], ['history and physical', 'differential diagnosis', 'inpatient', 'case presentation', 'rounds'], 'l'],
  ['MED 702', 'Clinical Medicine: Surgery and Emergency Clerkship', 6, ['MED 602'], 'sci', ['Surgical principles', 'Perioperative care', 'Emergency assessment', 'Procedures'], ['sterile technique', 'perioperative care', 'triage', 'emergency assessment'], 'l'],
  ['MED 703', 'Clinical Medicine: Paediatrics, Obstetrics and Psychiatry Clerkship', 6, ['MED 701'], 'sci', ['Child health', 'Pregnancy and delivery', 'Mental health assessment', 'Community care'], ['paediatrics', 'obstetrics', 'prenatal care', 'mental status examination'], 'l'],
  ['CE 201', 'Engineering Statics', 4, ['PHYS 201', 'MATH 152'], 'engr', ['Force systems', 'Equilibrium', 'Trusses', 'Centroids'], ['equilibrium', 'truss', 'centroid', 'moment']],
  ['CE 210', 'Mechanics of Materials', 4, ['CE 201'], 'engr', ['Stress and strain', 'Axial loading', 'Torsion', 'Bending'], ['stress', 'strain', 'torsion', 'bending moment']],
  ['CE 301', 'Structural Analysis', 4, ['CE 210'], 'engr', ['Determinate structures', 'Trusses and frames', 'Influence lines', 'Indeterminate structures'], ['determinate structure', 'influence line', 'moment distribution', 'indeterminate']],
  ['CE 310', 'Fluid Mechanics', 4, ['CE 201', 'MATH 152'], 'engr', ['Fluid properties', 'Hydrostatics', 'Bernoulli equation', 'Pipe flow'], ['viscosity', 'hydrostatics', 'Bernoulli equation', 'Reynolds number']],
  ['CE 320', 'Soil Mechanics', 4, ['CE 210'], 'engr', ['Soil properties', 'Permeability', 'Consolidation', 'Shear strength'], ['soil classification', 'permeability', 'consolidation', 'shear strength'], 'l'],
  ['CE 401', 'Transportation Engineering', 4, ['CE 210'], 'engr', ['Traffic flow', 'Highway design', 'Pavement', 'Planning'], ['traffic flow', 'level of service', 'geometric design', 'pavement']],
  ['CE 410', 'Civil Engineering Capstone Design', 4, ['CE 301', 'CE 310'], 'engr', ['Project scope', 'Design', 'Cost and schedule', 'Presentation'], ['scope', 'design', 'cost estimate', 'schedule', 'capstone']],
  ['JOUR 101', 'Introduction to Journalism', 4, ['ENG 101'], 'hum', ['News values', 'Reporting basics', 'Interviewing', 'Ethics'], ['news values', 'lead', 'interview', 'attribution', 'ethics']],
  ['JOUR 201', 'News Reporting and Writing', 4, ['JOUR 101'], 'hum', ['Beat reporting', 'Sources', 'Story structure', 'Editing'], ['beat', 'source', 'inverted pyramid', 'editing', 'fact-checking']],
  ['JOUR 301', 'Investigative and Public Affairs Reporting', 4, ['JOUR 201', 'POLS 101'], 'hum', ['Public records', 'Data reporting', 'Investigative methods', 'Accountability stories'], ['public records', 'data journalism', 'investigation', 'accountability']],
  ['JOUR 310', 'Media Law and Ethics', 4, ['JOUR 201'], 'hum', ['Press freedom', 'Libel', 'Privacy', 'Ethics codes'], ['press freedom', 'libel', 'privacy', 'shield law', 'ethics']],
  ['JOUR 410', 'Journalism Capstone: The Newsroom', 4, ['JOUR 301'], 'hum', ['Story pitches', 'Reporting', 'Editing', 'Publication'], ['pitch', 'reporting', 'editing', 'publication', 'newsroom']],
  ['AGRI 101', 'Introduction to Agriculture', 4, [], 'sci', ['Agricultural systems', 'Crops and livestock', 'Soils', 'Sustainability'], ['crop', 'livestock', 'soil', 'sustainability', 'agronomy']],
  ['AGRI 201', 'Soil Science', 4, ['AGRI 101', 'CHEM 101'], 'sci', ['Soil formation', 'Soil properties', 'Soil fertility', 'Soil conservation'], ['soil horizon', 'texture', 'fertility', 'pH', 'erosion'], 'l'],
  ['AGRI 210', 'Crop Science', 4, ['AGRI 201'], 'sci', ['Crop growth', 'Plant nutrition', 'Pest management', 'Harvest'], ['germination', 'photosynthesis', 'nutrient', 'integrated pest management', 'yield']],
  ['AGRI 220', 'Animal Science', 4, ['AGRI 101', 'BIOL 101'], 'sci', ['Animal nutrition', 'Breeding', 'Health', 'Production'], ['nutrition', 'breeding', 'genetics', 'animal health', 'husbandry']],
  ['FOR 201', 'Forest Ecology', 4, ['BIOL 102'], 'sci', ['Forest ecosystems', 'Succession', 'Forest soils', 'Wildlife'], ['succession', 'canopy', 'understory', 'forest ecosystem', 'biodiversity']],
  ['FOR 301', 'Silviculture and Forest Management', 4, ['FOR 201'], 'sci', ['Silvicultural systems', 'Regeneration', 'Thinning', 'Management plans'], ['silviculture', 'regeneration', 'thinning', 'rotation', 'management plan']],
  ['AGRI 410', 'Agriculture and Forestry Capstone', 4, ['AGRI 210', 'FOR 301'], 'sci', ['Field problem', 'Planning', 'Analysis', 'Presentation'], ['field study', 'management plan', 'analysis', 'capstone']],
  ['LANG 101', 'Foreign Language I', 4, [], 'hum', ['Sounds and greetings', 'Basic grammar', 'Everyday conversation', 'Reading short texts', 'Culture'], ['grammar', 'vocabulary', 'conjugation', 'pronunciation', 'culture']],
  ['LANG 102', 'Foreign Language II', 4, ['LANG 101'], 'hum', ['Past tenses', 'Conversation', 'Reading', 'Writing', 'Culture'], ['past tense', 'conversation', 'reading comprehension', 'composition']],
  ['PSYC 101', 'Introduction to Psychology', 4, [], 'hum', ['Methods', 'Brain and behaviour', 'Learning', 'Memory', 'Social psychology'], ['cognition', 'learning', 'memory', 'behaviour', 'social psychology']],
  ['SOC 101', 'Introduction to Sociology', 4, [], 'hum', ['Society and culture', 'Socialisation', 'Inequality', 'Institutions', 'Social change'], ['culture', 'socialisation', 'inequality', 'institution', 'social change']],
  ['ART 101', 'Introduction to Art', 4, [], 'hum', ['Elements of art', 'Drawing', 'Painting', 'Sculpture', 'Art history'], ['line', 'colour', 'composition', 'perspective', 'medium']],
  ['MUS 101', 'Introduction to Music', 4, [], 'hum', ['Rhythm and melody', 'Harmony', 'Musical forms', 'Listening', 'History of music'], ['rhythm', 'melody', 'harmony', 'form', 'timbre']],
  ['PHIL 101', 'Introduction to Philosophy', 4, [], 'hum', ['Logic and argument', 'Knowledge', 'Ethics', 'Political philosophy', 'Mind'], ['logic', 'epistemology', 'ethics', 'metaphysics', 'argument']],
  ['ASTR 101', 'Introduction to Astronomy', 4, [], 'sci', ['The night sky', 'The solar system', 'Stars', 'Galaxies', 'Cosmology'], ['orbit', 'planet', 'star', 'galaxy', 'telescope', 'light-year']],
  ['GEOL 101', 'Introduction to Geology', 4, [], 'sci', ['Minerals', 'Rocks', 'Plate tectonics', 'Earthquakes and volcanoes', 'Earth history'], ['mineral', 'rock', 'plate tectonics', 'fault', 'erosion', 'geologic time']],
  ['COMM 101', 'Public Speaking and Communication', 4, [], 'hum', ['Speech preparation', 'Delivery', 'Persuasion', 'Listening', 'Presentations'], ['delivery', 'persuasion', 'audience', 'rhetoric', 'presentation']],
  ['LAW 507', 'Legal Research and Writing', 3, [], 'hum', ['Research sources', 'Legal analysis', 'Objective writing', 'Citations'], ['research', 'legal analysis', 'citation', 'memorandum']],
  ['LAW 602', 'Criminal Procedure', 4, ['LAW 504'], 'hum', ['Searches and seizures', 'Interrogation', 'Right to counsel', 'Trial rights'], ['search and seizure', 'warrant', 'probable cause', 'Miranda', 'right to counsel']],
  ['LAW 603', 'Business Associations', 4, ['LAW 502'], 'hum', ['Agency', 'Partnerships', 'Corporations', 'Fiduciary duties'], ['agency', 'partnership', 'corporation', 'fiduciary duty', 'shareholder']],
  ['LAW 702', 'Professional Responsibility', 3, [], 'hum', ['The lawyer-client relationship', 'Confidentiality', 'Conflicts of interest', 'Duties to the court'], ['confidentiality', 'conflict of interest', 'professional responsibility', 'candour']],
  ['LAW 703', 'Constitutional Law II: Individual Rights', 3, ['LAW 505'], 'hum', ['Speech', 'Religion', 'Equal protection', 'Due process'], ['free speech', 'free exercise', 'equal protection', 'substantive due process']],
  ['LAW 704', 'Trial Advocacy', 3, ['LAW 601'], 'hum', ['Opening statements', 'Direct and cross examination', 'Objections', 'Closing argument'], ['opening statement', 'direct examination', 'cross-examination', 'objection', 'closing argument']],
  ['LAW 705', 'Legislation and Statutory Interpretation', 3, [], 'hum', ['Legislative process', 'Text and purpose', 'Canons', 'Agencies and statutes'], ['statutory interpretation', 'plain meaning', 'canon', 'legislative history']],
  ['LAW 710', 'Law Clinic or Seminar', 4, ['LAW 610'], 'hum', ['Client work', 'Case preparation', 'Seminar paper', 'Presentation'], ['clinic', 'client', 'case preparation', 'seminar paper']],
  ['LAW 720', 'Elective: International and Maritime Law', 3, [], 'hum', ['Sources of international law', 'Treaties', 'Maritime zones', 'Dispute settlement'], ['treaty', 'customary international law', 'maritime zone', 'arbitration']],
  ['LAW 730', 'Elective: Tax and Public Finance Law', 3, [], 'hum', ['Income', 'Deductions', 'Taxation of entities', 'Public finance'], ['gross income', 'deduction', 'tax base', 'public finance']],
  ['PADM 650', 'MPA: Public Policy Economics', 4, ['PADM 610'], 'hum', ['Market failure', 'Cost-benefit analysis', 'Public goods', 'Regulation'], ['market failure', 'cost-benefit analysis', 'public goods', 'regulation', 'externality']],
  ['PADM 660', 'MPA: Ethics and Leadership in Public Service', 4, [], 'hum', ['Public service ethics', 'Accountability', 'Leadership', 'Transparency'], ['public service ethics', 'accountability', 'transparency', 'conflict of interest']],
  ['PADM 670', 'MPA: Intergovernmental Relations', 3, ['PADM 610'], 'hum', ['Federalism', 'Grants', 'Local government', 'Intergovernmental management'], ['federalism', 'grant', 'local government', 'mandate']],
  ['MED 502', 'Neuroscience', 4, ['MED 401'], 'sci', ['Neuroanatomy', 'Sensory systems', 'Motor systems', 'Higher function'], ['neuron', 'synapse', 'sensory pathway', 'motor cortex', 'neurotransmitter']],
  ['MED 503', 'Immunology and Microbiology', 4, ['BIOL 102'], 'sci', ['Innate immunity', 'Adaptive immunity', 'Bacteria and viruses', 'Infection'], ['innate immunity', 'antibody', 'T cell', 'bacteria', 'virus', 'pathogen']],
  ['MED 603', 'Foundations of Medicine: Behavioural Science and Ethics', 3, [], 'sci', ['Patient communication', 'Behaviour and health', 'Medical ethics', 'Health systems'], ['patient communication', 'informed consent', 'medical ethics', 'health system']],
  ['MED 604', 'Foundations of Medicine: Organ Systems I', 5, ['MED 602'], 'sci', ['Cardiovascular', 'Respiratory', 'Renal', 'Gastrointestinal'], ['cardiovascular', 'respiratory', 'renal', 'gastrointestinal', 'pathophysiology']],
  ['MED 605', 'Foundations of Medicine: Organ Systems II', 5, ['MED 604'], 'sci', ['Endocrine', 'Reproductive', 'Musculoskeletal', 'Nervous system'], ['endocrine', 'reproductive', 'musculoskeletal', 'neurology', 'pathophysiology']],
  ['MED 704', 'Clinical Medicine: Family and Community Medicine', 6, ['MED 701'], 'sci', ['Primary care', 'Prevention', 'Chronic disease', 'Community health'], ['primary care', 'prevention', 'chronic disease', 'community health'], 'l'],
  ['MED 705', 'Clinical Medicine: Neurology and Psychiatry', 6, ['MED 701'], 'sci', ['Neurological examination', 'Stroke', 'Mood disorders', 'Case presentations'], ['neurological examination', 'stroke', 'mood disorder', 'case presentation'], 'l'],
  ['MED 801', 'Advanced Clinical Electives and Sub-Internship', 8, ['MED 703'], 'sci', ['Sub-internship', 'Elective rotations', 'Advanced patient care', 'Residency preparation'], ['sub-internship', 'rotation', 'residency', 'patient care'], 'l'],
  ['GEN 201', 'General Education Seminar: Literature', 4, [], 'hum', ['Seminar foundations', 'Core readings', 'Discussion', 'Research', 'Seminar paper'], ['seminar', 'reading', 'discussion', 'research', 'argument']],
  ['GEN 202', 'General Education Seminar: History', 4, [], 'hum', ['Seminar foundations', 'Core readings', 'Discussion', 'Research', 'Seminar paper'], ['seminar', 'reading', 'discussion', 'research', 'argument']],
  ['GEN 203', 'General Education Seminar: Government', 4, [], 'hum', ['Seminar foundations', 'Core readings', 'Discussion', 'Research', 'Seminar paper'], ['seminar', 'reading', 'discussion', 'research', 'argument']],
  ['GEN 204', 'General Education Seminar: Economics', 4, [], 'hum', ['Seminar foundations', 'Core readings', 'Discussion', 'Research', 'Seminar paper'], ['seminar', 'reading', 'discussion', 'research', 'argument']],
  ['GEN 205', 'General Education Seminar: Science', 4, [], 'hum', ['Seminar foundations', 'Core readings', 'Discussion', 'Research', 'Seminar paper'], ['seminar', 'reading', 'discussion', 'research', 'argument']],
  ['GEN 206', 'General Education Seminar: Society', 4, [], 'hum', ['Seminar foundations', 'Core readings', 'Discussion', 'Research', 'Seminar paper'], ['seminar', 'reading', 'discussion', 'research', 'argument']],
];

// ------------------------------------------------------------------ programmes (degrees)
const CATHOLIC_COURSES = [
  ['THEO 101', 'Faith, Reason and Inquiry', 3, [], 'hum', ['Questions and methods', 'Reasoning from evidence', 'Belief and knowledge', 'The limits of an argument', 'Dialogue across traditions', 'Research and synthesis'], ['faith and reason', 'evidence', 'argument', 'tradition']],
  ['THEO 201', 'Scripture and Interpretation', 3, ['THEO 101'], 'hum', ['Historical and literary context', 'Genre and authorship', 'Reading a passage closely', 'Tradition and interpretation', 'Comparative readings', 'Source-based essay'], ['scripture', 'genre', 'context', 'interpretation']],
  ['PHIL 210', 'Ethics and Moral Philosophy', 3, ['THEO 101'], 'hum', ['Moral questions and reasons', 'Virtue and character', 'Duties and consequences', 'Conscience and judgment', 'Applied ethical cases', 'Defend a moral conclusion'], ['ethics', 'virtue', 'duty', 'conscience']],
  ['HIST 230', 'Church, State and Republic', 3, ['HIST 110'], 'hum', ['Local religious communities', 'The founding generation', 'Conscience and civic law', 'Education and public life', 'Primary source workshop', 'Historical argument'], ['conscience', 'civic law', 'primary source', 'historical argument']],
  ['THEO 301', 'Justice and the Common Good', 3, ['PHIL 210'], 'hum', ['Human dignity and institutions', 'Work and fair exchange', 'Poverty and mutual aid', 'Rights and duties', 'Public service cases', 'Policy reflection'], ['dignity', 'common good', 'justice', 'service']],
  ['LIT 220', 'Literature, Rhetoric and Human Experience', 3, ['ENG 101'], 'hum', ['Close reading', 'Voice and structure', 'Rhetoric and audience', 'Character and choice', 'Evidence in interpretation', 'Revised critical essay'], ['close reading', 'rhetoric', 'interpretation', 'evidence']],
  ['THEO 320', 'Religious Liberty and Civic Life', 3, ['HIST 230'], 'hum', ['Conscience and liberty', 'Pluralism and institutions', 'Rights and responsibilities', 'Case law and public reasoning', 'Structured debate', 'Research paper'], ['religious liberty', 'pluralism', 'rights', 'public reasoning']],
  ['SCI 230', 'Science, Nature and Responsibility', 3, ['BIOL 101'], 'sci', ['Observation and measurement', 'Uncertainty and models', 'Living systems', 'Environmental stewardship', 'Evidence in public decisions', 'Laboratory report'], ['observation', 'uncertainty', 'model', 'stewardship']],
  ['THEO 401', 'Leadership, Service and Vocation', 3, ['THEO 301'], 'hum', ['Calling and responsibility', 'Leadership and accountability', 'Listening and deliberation', 'Service placement review', 'Case conference', 'Professional reflection'], ['vocation', 'accountability', 'deliberation', 'service']],
  ['PHIL 410', 'Senior Seminar in Philosophy and Public Life', 3, ['PHIL 210'], 'hum', ['Choose a tractable question', 'Survey primary sources', 'Build a defensible thesis', 'Workshop: objections and reply', 'Present the argument', 'Final portfolio'], ['thesis', 'primary source', 'objection', 'synthesis']],
  ['THEO 410', 'Capstone: Faith, Work and Public Service', 3, ['THEO 401'], 'hum', ['Frame a public problem', 'Consult affected communities', 'Compare ethical approaches', 'Develop an action proposal', 'Peer review and revision', 'Oral defence and final report'], ['capstone', 'community', 'ethical approach', 'oral defence']],
  ['COMM 310', 'Dialogue, Mediation and Civic Leadership', 3, ['LIT 220'], 'hum', ['Listening and accurate summary', 'Disagreement without caricature', 'Mediation practice', 'Meeting design', 'Facilitation and feedback', 'Community dialogue portfolio'], ['dialogue', 'mediation', 'facilitation', 'feedback']],
];
const CU_CORE = ['ENG 101', 'MATH 101', 'HIST 110', 'POLS 101', 'ECON 201', 'BIOL 101', 'ENG 210', 'HIST 210'];
const PROGRAMS = {
  university: {
    mpa: { name: 'Master of Public Administration', degree: 'MPA', terms: 6, grad: true, needsBachelor: true, minGpa: 3.0, req: ['PADM 610', 'PADM 620', 'PADM 630', 'PADM 640', 'PADM 650', 'PADM 660', 'PADM 670', 'PADM 690'], slots: [['PADM 610', 'PADM 620', 'PADM 660'], ['PADM 630', 'PADM 640', 'PADM 650'], ['PADM 670'], ['PADM 690']] },
    jd: { name: 'Juris Doctor', degree: 'JD', terms: 9, grad: true, needsBachelor: true, minGpa: 2.0, req: ['LAW 501', 'LAW 502', 'LAW 503', 'LAW 504', 'LAW 505', 'LAW 506', 'LAW 507', 'LAW 601', 'LAW 602', 'LAW 603', 'LAW 610', 'LAW 701', 'LAW 702', 'LAW 703', 'LAW 704', 'LAW 705', 'LAW 710'], slots: [['LAW 501', 'LAW 502', 'LAW 503', 'LAW 507'], ['LAW 504', 'LAW 505', 'LAW 506'], ['LAW 601', 'LAW 610', 'LAW 602'], ['LAW 701', 'LAW 603', 'LAW 702'], ['LAW 703', 'LAW 704', 'LAW 705'], ['LAW 710', 'LAW 720', 'LAW 730']] },
    md: { name: 'Doctor of Medicine', degree: 'MD', terms: 12, grad: true, needsBachelor: true, minGpa: 2.0, req: ['MED 601', 'MED 501', 'MED 502', 'MED 503', 'MED 602', 'MED 603', 'MED 604', 'MED 605', 'MED 701', 'MED 702', 'MED 703', 'MED 704', 'MED 705', 'MED 801'], slots: [['MED 601', 'MED 501', 'MED 502'], ['MED 503', 'MED 602', 'MED 603'], ['MED 604'], ['MED 605'], ['MED 701', 'MED 702'], ['MED 703', 'MED 704'], ['MED 705'], ['MED 801']] },
    pa: { name: 'Bachelor of Public Administration', degree: 'BPA', terms: 12, minGpa: 2.0, core: CU_CORE, req: ['PADM 200', 'PADM 301', 'PADM 310', 'PADM 320', 'PADM 410', 'POLS 220', 'ECON 202', 'MATH 220'], slots: [[], [], ['PADM 200', 'ECON 202'], ['MATH 220', 'POLS 220'], ['PADM 310'], ['PADM 301', 'PADM 320'], ['PADM 410']] },
    prelaw: { name: 'Bachelor of Arts, Political Science (Pre-Law)', degree: 'BA', terms: 12, minGpa: 2.0, core: CU_CORE, req: ['POLS 220', 'LAW 101', 'ECON 202', 'MATH 220', 'PADM 200'], slots: [[], [], ['LAW 101'], ['POLS 220', 'ECON 202'], ['MATH 220', 'PADM 200']] },
    premed: { name: 'Bachelor of Science, Biology (Pre-Med)', degree: 'BS', terms: 12, minGpa: 2.0, core: ['ENG 101', 'MATH 101', 'HIST 110', 'POLS 101', 'ENG 210', 'HIST 210'], req: ['BIOL 101', 'BIOL 102', 'CHEM 101', 'CHEM 102', 'PHYS 201', 'PHYS 202', 'MATH 151', 'MED 401', 'MED 501'], slots: [['BIOL 101', 'CHEM 101'], ['BIOL 102', 'CHEM 102', 'MATH 151'], ['PHYS 201'], ['PHYS 202', 'MED 401'], ['MED 501']] },
    econ: { name: 'Bachelor of Science, Economics and Finance', degree: 'BS', terms: 12, minGpa: 2.0, core: CU_CORE, req: ['ECON 202', 'MATH 151', 'MATH 220', 'ECON 301', 'MATH 110'], slots: [[], ['ECON 202', 'MATH 151'], ['MATH 220', 'MATH 110'], ['ECON 301']] },
    ce: { name: 'Bachelor of Science, Civil Engineering', degree: 'BS', terms: 12, minGpa: 2.0, core: ['ENG 101', 'HIST 110', 'POLS 101', 'ECON 201', 'ENG 210'], req: ['MATH 151', 'MATH 152', 'PHYS 201', 'CHEM 101', 'CE 201', 'CE 210', 'CE 301', 'CE 310', 'CE 320', 'CE 401', 'CE 410'], slots: [['MATH 151', 'CHEM 101'], ['MATH 152', 'PHYS 201'], ['CE 201'], ['CE 210', 'CE 310'], ['CE 301', 'CE 320'], ['CE 401'], ['CE 410']] },
    cs: { name: 'Bachelor of Science, Computer Science', degree: 'BS', terms: 12, minGpa: 2.0, core: ['ENG 101', 'MATH 101', 'HIST 110', 'POLS 101', 'ENG 210'], req: ['CS 101', 'MATH 230', 'CS 201', 'CS 301', 'CS 310', 'CS 350', 'CS 410', 'MATH 151', 'MATH 220'], slots: [['CS 101'], ['MATH 230', 'MATH 151'], ['CS 201', 'MATH 220'], ['CS 301', 'CS 310'], ['CS 350'], ['CS 410']] },
    jour: { name: 'Bachelor of Arts, Journalism', degree: 'BA', terms: 12, minGpa: 2.0, core: CU_CORE, req: ['JOUR 101', 'JOUR 201', 'JOUR 301', 'JOUR 310', 'JOUR 410'], slots: [[], ['JOUR 101'], ['JOUR 201'], ['JOUR 301', 'JOUR 310'], [], ['JOUR 410']] },
    agr: { name: 'Bachelor of Science, Agriculture and Forestry', degree: 'BS', terms: 12, minGpa: 2.0, core: ['ENG 101', 'MATH 101', 'HIST 110', 'ECON 201', 'ENG 210'], req: ['AGRI 101', 'CHEM 101', 'BIOL 101', 'BIOL 102', 'AGRI 201', 'AGRI 210', 'AGRI 220', 'FOR 201', 'FOR 301', 'AGRI 410'], slots: [['AGRI 101', 'CHEM 101', 'BIOL 101'], ['BIOL 102', 'AGRI 201'], ['AGRI 210', 'AGRI 220', 'FOR 201'], ['FOR 301'], [], ['AGRI 410']] },
  },
  catholic_college: {
    ba: { name: 'Bachelor of Arts in Catholic Liberal Arts', degree: 'BA', terms: 12, minGpa: 2.0, core: ['ENG 101', 'MATH 101', 'HIST 110', 'POLS 101', 'ENG 210', 'HIST 210'], req: CATHOLIC_COURSES.map((c) => c[0]), slots: CATHOLIC_COURSES.map((c) => [c[0]]) },
  },
};
const ELECTIVES = { catholic_college: ['ENG 210', 'HIST 210', 'POLS 101', 'ECON 201', 'BIOL 101', 'MATH 101', 'LANG 101', 'PHIL 101', 'SOC 101', 'ART 101', 'MUS 101', 'COMM 101'], university: ['ENG 210', 'HIST 210', 'POLS 220', 'ECON 202', 'MATH 110', 'MATH 220', 'CS 101', 'JOUR 101', 'AGRI 101', 'BIOL 101', 'LAW 101', 'PADM 200', 'HIST 110', 'LANG 101', 'LANG 102', 'PSYC 101', 'SOC 101', 'ART 101', 'MUS 101', 'PHIL 101', 'ASTR 101', 'GEOL 101', 'COMM 101', 'MATH 151', 'GEN 201', 'GEN 202', 'GEN 203', 'GEN 204', 'GEN 205', 'GEN 206'] };

// ------------------------------------------------------------------ places: buildings and rooms (physical location context)
export const PLACES = {
  military_college: {
    name: 'the Military College', campus: 'the Military College on the River Road',
    rooms: [
      { id: 'mc-strategy-1', b: 'Strategy Hall', r: 'Seminar Room 1', depts: ['mil'] },
      { id: 'mc-strategy-2', b: 'Strategy Hall', r: 'War-Map Room', depts: ['mil'] },
      { id: 'mc-const-1', b: 'Constitutional & History Hall', r: 'Lecture Room A', depts: ['hum'] },
      { id: 'mc-const-2', b: 'Constitutional & History Hall', r: 'Seminar Room B', depts: ['hum'] },
      { id: 'mc-engr-1', b: 'Engineering & Artillery Hall', r: 'Mathematics Room 101', depts: ['math'] },
      { id: 'mc-engr-2', b: 'Engineering & Artillery Hall', r: 'Engineering Laboratory', depts: ['engr'] },
      { id: 'mc-engr-3', b: 'Engineering & Artillery Hall', r: 'Science Laboratory', depts: ['sci'] },
      { id: 'mc-hall', b: 'The Hall of the Military College', r: 'Lecture Theatre', depts: ['math', 'sci', 'hum', 'mil', 'engr'] },
      { id: 'mc-field', b: 'The Military College grounds', r: 'Parade ground and gymnasium', depts: ['pe'] },
    ],
  },
  naval_academy: {
    name: 'the Naval Academy', campus: 'the Naval Academy down the River Road by the river',
    rooms: [
      { id: 'na-acad-1', b: 'The Naval Academy academic hall', r: 'Mathematics Room 201', depts: ['math'] },
      { id: 'na-acad-2', b: 'The Naval Academy academic hall', r: 'Science Laboratory', depts: ['sci'] },
      { id: 'na-seam', b: 'The Seamanship and Navigation Hall', r: 'Chart Room', depts: ['nav'] },
      { id: 'na-engr', b: 'The Naval Engineering Wing', r: 'Propulsion and Circuits Laboratory', depts: ['engr'] },
      { id: 'na-fleet', b: 'The Hall of the Fleet', r: 'Lecture Room', depts: ['hum', 'mil'] },
      { id: 'na-river', b: 'The Naval Academy waterfront', r: 'Boat basin and drill field', depts: ['pe', 'nav'] },
    ],
  },
  high_school: {
    name: 'the High School', campus: 'the Esopus High School',
    rooms: [
      { id: 'hs-101', b: 'the Esopus High School', r: 'Room 101 (English and history)', depts: ['hum'] },
      { id: 'hs-102', b: 'the Esopus High School', r: 'Room 102 (Mathematics)', depts: ['math'] },
      { id: 'hs-lab', b: 'the Esopus High School', r: 'Science Laboratory', depts: ['sci'] },
      { id: 'hs-gym', b: 'the Esopus High School', r: 'Gymnasium', depts: ['pe'] },
    ],
  },
  common_school: {
    name: 'the Common School', campus: 'the Common School on Front Street by Kings Bend Square',
    rooms: [
      { id: 'cs-lower', b: 'the Common School on Front Street', r: 'Lower classroom (kindergarten to grade 4)', depts: ['hum', 'math', 'sci', 'pe'] },
      { id: 'cs-upper', b: 'the Common School on Front Street', r: 'Upper classroom (grades 5 to 8)', depts: ['hum', 'math', 'sci', 'pe'] },
    ],
  },
  catholic_college: {
    name: 'St. Brigid Catholic College', campus: 'St. Brigid Catholic College, beside Esopus University',
    rooms: [
      { id: 'cath:theology', b: 'St. Brigid Hall', r: 'Theology and Moral Philosophy Hall', depts: ['hum'] },
      { id: 'cath:history', b: 'St. Brigid Hall', r: 'Church and Republic History Hall', depts: ['hum'] },
      { id: 'cath:literature', b: 'St. Brigid Hall', r: 'Literature and Rhetoric Hall', depts: ['hum'] },
      { id: 'cath:science', b: 'St. Brigid Hall', r: 'Natural Philosophy and Science Hall', depts: ['sci', 'math'] },
    ],
  },
  university: {
    name: 'the University', campus: 'the University of the Republic',
    rooms: [
      { id: 'u-arts', b: 'Arts and Letters Hall', r: 'Lecture Hall 1', depts: ['hum'] },
      { id: 'u-sci', b: 'Sciences Hall', r: 'Lecture Hall 2', depts: ['math'] },
      { id: 'u-lab', b: 'Sciences Hall', r: 'Teaching Laboratory', depts: ['sci', 'engr'] },
      { id: 'u-law', b: 'School of Law', r: 'Moot Court Room', depts: ['law'] },
      { id: 'u-med', b: 'College of Medicine', r: 'Anatomy Laboratory and lecture room', depts: ['med'] },
      { id: 'u-padm', b: 'School of Public Administration', r: 'Seminar Room', depts: ['padm'] },
    ],
  },
};
const roomDept = (c) => (/^LAW [5-7]/.test(c.code) ? 'law' : /^MED [4-7]/.test(c.code) ? 'med' : /^PADM 6/.test(c.code) ? 'padm' : c.dept);

// ------------------------------------------------------------------ bells
const BELLS_ACAD = [[480, 535], [540, 595], [600, 655], [660, 715], [790, 850], [855, 915]];
const BELLS_SCHOOL = [[540, 590], [595, 645], [650, 700], [780, 830], [835, 885]];
const BELLS_UNIV = [[540, 615], [630, 705], [780, 855], [870, 945]];
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

// ------------------------------------------------------------------ build catalogue
const COURSES = {};
const COURSE_LIST = {};
function mkCourse(inst, t) {
  const [code, title, credits, prereqs, dept, units, terms, kind] = t;
  return { inst, code, title, credits, prereqs: prereqs || [], dept, units, terms, kind: kind || 'c', offered: [0, 1, 2] };
}
function addCourses(inst, list) { COURSES[inst] ||= {}; COURSE_LIST[inst] ||= []; for (const c of list) if (!COURSES[inst][c.code]) { COURSES[inst][c.code] = c; COURSE_LIST[inst].push(c); } }
function k12Code(s, g) { const P = { ela: 'ELA', math: 'MATH', sci: 'SCI', soc: 'SOC', pe: 'PE', art: 'ART' }[s]; return P + ' ' + (g === 0 ? 'K' : g >= 9 ? g + '0' : String(g)); }
function k12Units(g, title, terms) {
  const out = [], base = title.replace(/^.*: /, '');
  for (let i = 0; i < 6; i++) { const t = terms[i % terms.length]; out.push(i < terms.length ? base + ': ' + t : 'Practice, review and assessment: ' + t); }
  return out;
}
function buildCatalogue() {
  if (COURSE_LIST.military_college) return;
  addCourses('military_college', MC.map((t) => mkCourse('military_college', t)));
  for (const mj of Object.values(MC_MAJORS)) addCourses('military_college', mj.map((t) => mkCourse('military_college', t)));
  addCourses('naval_academy', NA.map((t) => mkCourse('naval_academy', t)));
  for (const mj of Object.values(NA_MAJORS)) addCourses('naval_academy', mj.map((t) => mkCourse('naval_academy', t)));
  addCourses('university', CU.map((t) => mkCourse('university', t)));
  addCourses('catholic_college', CATHOLIC_COURSES.map((t) => mkCourse('catholic_college', t)));
  addCourses('catholic_college', CU.filter((t) => ['ENG 101', 'MATH 101', 'HIST 110', 'POLS 101', 'ECON 201', 'BIOL 101', 'ENG 210', 'HIST 210', 'PHIL 101', 'COMM 101', 'LANG 101', 'SOC 101', 'ART 101', 'MUS 101'].includes(t[0])).map((t) => mkCourse('catholic_college', t)));
  const k = [];
  for (let g = 0; g <= 12; g++) for (const s of K12_SUBJECTS) {
    const L = K12_LINES[s], [title, terms] = L.by[g];
    const pre = g > 0 && s !== 'pe' && s !== 'art' ? [k12Code(s, g - 1)] : [];
    k.push({ inst: g >= 9 ? 'high_school' : 'common_school', code: k12Code(s, g), title: gradeName(g) + ' ' + title, credits: g >= 9 ? (s === 'pe' || s === 'art' ? 0.5 : 1) : 0, prereqs: pre, dept: L.dept, units: k12Units(g, title, terms), terms, kind: L.dept === 'pe' ? 'p' : L.dept === 'sci' ? 'l' : 'c', offered: [0, 1, 2], grade: g, subject: s, line: L.name });
  }
  addCourses('common_school', k.filter((c) => c.inst === 'common_school'));
  addCourses('high_school', k.filter((c) => c.inst === 'high_school'));
}
export function courseOf(inst, code) { buildCatalogue(); return COURSES[inst]?.[code] || COURSES.common_school?.[code] || COURSES.high_school?.[code] || null; }
export function findCourses(code) { buildCatalogue(); const out = []; for (const inst of Object.keys(COURSES)) if (COURSES[inst][code]) out.push(COURSES[inst][code]); return out; }
export function allCourses() { buildCatalogue(); return Object.values(COURSE_LIST).flat(); }

const PLANS = {};
function planFor(inst, progKey) {
  buildCatalogue();
  const key = inst + ':' + progKey; if (PLANS[key]) return PLANS[key];
  let slots = [], prog;
  const academy = inst === 'military_college' || inst === 'naval_academy';
  if (academy) {
    const core = inst === 'military_college' ? MC_CORE_SLOTS : NA_CORE_SLOTS, majors = inst === 'military_college' ? MC_MAJORS : NA_MAJORS;
    const mj = majors[progKey] || Object.values(majors)[0];
    slots = Array.from({ length: 12 }, (_, i) => [...(core[i] || [])]);
    mj.forEach((m, j) => { slots[[6, 7, 8, 10, 11][Math.min(j, 4)]].push(m[0]); });
    if (inst === 'military_college') { slots[7].push('HIST 302', 'LANG 201'); slots[9].push('LDR 401', 'PHIL 310', 'MS 350'); }
    else { slots[6].push('EM 211', 'HE 201'); slots[7].push('SM 210'); slots[8].push('SP 211'); slots[9].push('NN 302', 'LDR 401', 'NS 310'); slots[10].push('NS 410'); slots[11].push('HH 304', 'LANG 201'); }
    prog = { name: (majors[progKey] ? progKey : Object.keys(majors)[0]), degree: 'BS', terms: 12, minGpa: 2.0, academy: true };
  } else {
    const catalogue = PROGRAMS[inst] || PROGRAMS.university;
    prog = catalogue[progKey] || catalogue.pa || Object.values(catalogue)[0];
    slots = Array.from({ length: prog.terms }, (_, i) => [...(prog.slots[i] || [])]);
    if (!prog.grad) {
      const fill = [...(prog.core || [])];
      for (const c of prog.req || []) if (!fill.includes(c)) fill.push(c);
      let fi = 0, ei = 0;
      for (let i = 0; i < slots.length; i++) {
        let guard = 0;
        while (slots[i].length < 5 && guard++ < 80) {
          let c;
          if (fi < fill.length) c = fill[fi++]; else { const list = ELECTIVES[inst] || ELECTIVES.university; c = list[ei++ % list.length]; }
          if (c && !slots.flat().includes(c)) slots[i].push(c);
          if (fi >= fill.length && ei > ELECTIVES.university.length * 2) break;
        }
      }
    }
  }
  const planned = [];
  slots.forEach((cs, i) => { for (const c of cs) if (COURSES[inst][c]) planned.push({ code: c, term: i }); });
  const core = new Set(), major = new Set();
  if (academy) { for (const sl of (inst === 'military_college' ? MC_CORE_SLOTS : NA_CORE_SLOTS)) for (const c of sl) core.add(c); for (const m of (inst === 'military_college' ? MC_MAJORS : NA_MAJORS)[progKey] || Object.values(inst === 'military_college' ? MC_MAJORS : NA_MAJORS)[0]) major.add(m[0]); }
  else { if (!prog.grad) for (const c of prog.core || []) core.add(c); for (const c of prog.req || []) major.add(c); }
  const P = { inst, key: progKey, prog, slots, planned, core, major };
  P.coreCredits = [...core].reduce((a, c) => a + COURSES[inst][c].credits, 0);
  P.majorCredits = [...major].reduce((a, c) => a + COURSES[inst][c].credits, 0);
  P.totalCredits = planned.reduce((a, p) => a + COURSES[inst][p.code].credits, 0);
  return (PLANS[key] = P);
}
export function majorsOf(inst) { return inst === 'military_college' ? Object.keys(MC_MAJORS) : inst === 'naval_academy' ? Object.keys(NA_MAJORS) : inst === 'university' ? Object.keys(PROGRAMS.university) : inst === 'catholic_college' ? Object.keys(PROGRAMS.catholic_college) : []; }

// ------------------------------------------------------------------ calendar
const S = (G) => G.career.s;
export function epochOf(G) { const e = S(G).academyLife?.epoch; return Number.isFinite(e) ? e : 1; }
export function termIndexOf(G, day = S(G).day || 1) { return Math.floor((day - epochOf(G)) / TERM_LEN); }   // may be negative before epoch
const termInYear = (ti) => ((ti % TERMS) + TERMS) % TERMS;
const academicYearOf = (ti) => Math.floor(ti / TERMS);
function termStartDay(G, ti) { return epochOf(G) + ti * TERM_LEN; }
export function termInfo(G, day = S(G).day || 1) {
  const ti = termIndexOf(G, day), inTerm = day - termStartDay(G, ti) + 1;
  const names = ['Autumn', 'Spring', 'Summer'];
  return { index: ti, academicYear: academicYearOf(ti) + 1, term: termInYear(ti) + 1, name: names[termInYear(ti)] + ' term', dayOfTerm: inTerm, week: Math.floor((inTerm - 1) * 3 / TERM_LEN) + 1, weeks: 3 };
}

// ------------------------------------------------------------------ save state
// s.realSchools = { v:1, ep, lt, st:{ id: [inst, prog, cohortTerm, grade0, flags, seed, delta, name] }, you?:[...] }
// inst: 0 military_college, 1 naval_academy, 2 k12 (common/high), 3 university, 4 catholic_college
// flags: bit0 graduated, bit1 left, bit2 retained once this year, bits 3.. female?, bit4 player
const INSTS = ['military_college', 'naval_academy', 'k12', 'university', 'catholic_college'];
const F = { INST: 0, PROG: 1, COH: 2, G0: 3, FL: 4, SEED: 5, DL: 6, NAME: 7 };
const SEEN = new WeakSet();
export function stateOf(G) {
  const s = S(G);
  let R = s.realSchools;
  if (!R || typeof R !== 'object' || Array.isArray(R)) R = s.realSchools = {};
  if (SEEN.has(R)) return R;
  R.v = 1;
  R.st = R.st && typeof R.st === 'object' && !Array.isArray(R.st) ? R.st : {};
  R.attendance = R.attendance && typeof R.attendance === 'object' && !Array.isArray(R.attendance) ? R.attendance : {};
  for (const id of Object.keys(R.st)) { const r = R.st[id]; if (!Array.isArray(r) || r.length < 8) delete R.st[id]; }
  R.lt = Number.isFinite(R.lt) ? R.lt : (s.day || 1);
  SEEN.add(R);
  return R;
}

// ------------------------------------------------------------------ people: students and faculty are real named citizens
function citizens(G) { G.seed ||= {}; if (!Array.isArray(G.seed.npcs)) G.seed.npcs = []; return G.seed.npcs; }
const slug = (n) => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '_');
function citizenByName(G, name) { return citizens(G).find((c) => c && c.name === name) || null; }

// gather the students who exist in the world now
function gatherStudents(G) {
  const s = S(G), out = [];
  // service academy roll (academyservice.js) with academy life records (academylife.js) for class year and major
  const roll = s.acadService?.students || [];
  const AL = s.academyLife?.rec || {};
  for (const st of roll) {
    if (!st || st.status !== 'student') continue;
    const inst = st.acad === 'naval' ? 'naval_academy' : 'military_college';
    const ar = AL[st.id];
    const year = Array.isArray(ar) ? clamp(ar[1] | 0, 1, 4) : (st.year >= 3 ? 4 : st.year === 2 ? 2 : 1);
    const majors = majorsOf(inst);
    let prog = majors[hashStr('mjr' + st.id) % majors.length];
    if (Array.isArray(ar)) {   // map academy life majors onto the real majors
      const alm = ['Military Strategy', 'Civil & Military Engineering', 'International Affairs & Law', 'Leadership & Command', 'Military History', 'Naval Architecture & Engineering', 'Oceanography & Navigation', 'Political Science & Law', 'Cyber & Signals', 'History'][ar[4] | 0];
      const map = { 'Military Strategy': 'Defense and Strategic Studies', 'Civil & Military Engineering': 'Mechanical Engineering', 'International Affairs & Law': 'Political Science', 'Leadership & Command': 'Defense and Strategic Studies', 'Military History': 'History', 'Naval Architecture & Engineering': 'Naval Architecture', 'Oceanography & Navigation': 'Ocean Engineering', 'Political Science & Law': 'Political Science and Maritime Strategy', 'Cyber & Signals': 'Aerospace and Weapons Engineering', 'History': 'Political Science and Maritime Strategy' };
      if (alm && majors.includes(map[alm])) prog = map[alm];
    }
    out.push({ id: 'a:' + st.id, name: st.name, inst, prog, year, fem: !!st.fem });
  }
  if (Array.isArray(s.academyLife?.you)) { const y = s.academyLife.you; const inst = y[0] ? 'naval_academy' : 'military_college'; out.push({ id: 'you', name: G.seed?.you?.name || s.name || 'You', inst, prog: majorsOf(inst)[0], year: clamp(y[1] | 0, 1, 4), player: true }); }
  // children of the town and the families (folk.js): age 5..17 -> kindergarten..grade 12
  const kids = s.folk?.kids || [];
  for (const k of kids) {
    if (!k?.name) continue;
    const age = Number.isFinite(k.age) ? k.age : 10;
    if (age < 5 || age > 18) continue;
    out.push({ id: 'k:' + slug(k.name), name: k.name, inst: 'k12', grade: clamp(age - 5, 0, 12), age });
  }
  // young citizens on the world roster (stage child), if the roster carries them
  for (const c of citizens(G)) {
    if (!c?.name) continue;
    const age = Number.isFinite(c.age) ? c.age : null;
    if ((c.stage === 'child' || (age !== null && age >= 5 && age < 18)) && !(age !== null && age < 5)) {
      const id = 'k:' + slug(c.name); if (!out.some((o) => o.id === id)) out.push({ id, name: c.name, inst: 'k12', grade: clamp((age ?? 10) - 5, 0, 12), age });
    }
  }
  return out;
}

// university students: real adult citizens of the roster who are not academy students; a share study at the University
const UNI_KEY = ['pa', 'prelaw', 'premed', 'econ', 'ce', 'cs', 'jour', 'agr', 'mpa', 'jd', 'md'];
function gatherUniversity(G, taken) {
  const out = [], C = citizens(G);
  for (const c of C) {
    if (!c?.name || taken.has(c.name)) continue;
    const age = Number.isFinite(c.age) ? c.age : 30;
    if (c.stage === 'child' || age < 18) continue;
    const h = hashStr('uni:' + c.name);
    if (h % 100 >= 9) continue;
    let prog = UNI_KEY[(h >>> 3) % UNI_KEY.length];
    if (['mpa', 'jd', 'md'].includes(prog) && age < 22) prog = 'pa';
    const terms = PROGRAMS.university[prog].terms;
    const done = (h >>> 7) % terms;   // terms already completed
    out.push({ id: 'u:' + slug(c.name), name: c.name, inst: 'university', prog, termsDone: done });
    taken.add(c.name);
    if (out.length >= 60) break;
  }
  return out;
}

function gatherCatholicCollege(G, taken) {
  const out = [];
  for (const c of citizens(G)) {
    if (!c?.name || taken.has(c.name) || c.stage === 'child' || (Number.isFinite(c.age) && c.age < 18)) continue;
    const h = hashStr('catholic-college:' + c.name);
    if (h % 100 >= 7) continue;
    out.push({ id: 'c:' + slug(c.name), name: c.name, inst: 'catholic_college', prog: 'ba', termsDone: (h >>> 7) % 12 });
    taken.add(c.name); if (out.length >= 48) break;
  }
  return out;
}
function newRec(G, p, ti) {
  const r = new Array(8).fill(0);
  r[F.SEED] = hashStr('rs:' + p.id + ':' + p.name) % 1000000;
  r[F.NAME] = p.name;
  const ab = aptitude(r[F.SEED]);
  r[F.DL] = 0; r[F.FL] = 0;
  if (p.inst === 'k12') { r[F.INST] = 2; r[F.PROG] = p.grade; r[F.COH] = ti; r[F.G0] = p.grade; }
  else if (p.inst === 'university') { r[F.INST] = 3; r[F.PROG] = Math.max(0, UNI_KEY.indexOf(p.prog)); r[F.COH] = ti - p.termsDone; }
  else if (p.inst === 'catholic_college') { r[F.INST] = 4; r[F.PROG] = 0; r[F.COH] = ti - p.termsDone; }
  else { r[F.INST] = p.inst === 'naval_academy' ? 1 : 0; const mj = majorsOf(p.inst); r[F.PROG] = Math.max(0, mj.indexOf(p.prog)); r[F.COH] = ti - (p.year - 1) * TERMS - termInYear(ti); }
  return r;
}
function aptitude(seed) { const r = rng('apt:' + seed); return { ability: 0.35 + r() * 0.6, diligence: 0.35 + r() * 0.6, attend: 0.7 + r() * 0.3 }; }

// keep records in step with who is in school
export function syncStudents(G) {
  const R = stateOf(G), ti = termIndexOf(G);
  const studs = gatherStudents(G);
  const taken = new Set(studs.map((p) => p.name));
  for (const p of gatherUniversity(G, taken)) studs.push(p);
  for (const p of gatherCatholicCollege(G, taken)) studs.push(p);
  const live = new Set();
  for (const p of studs) {
    live.add(p.id);
    let r = R.st[p.id];
    if (!r) { r = R.st[p.id] = newRec(G, p, ti); }
    else if (r[F.NAME] !== p.name && p.id.startsWith('a:')) {   // a roll slot filled by a new intake
      if ((r[F.FL] & 1) || p.year === 1) R.st[p.id] = newRec(G, p, ti);
    }
    if (p.inst === 'k12' && !(r[F.FL] & 1)) { /* grade tracked by the record */ }
  }
  // students who left the rolls: academy graduates are marked graduated when their class year finished; others kept for their transcript
  for (const id of Object.keys(R.st)) if (!live.has(id) && id.startsWith('a:')) { const r = R.st[id]; r[F.FL] |= 1; }
  // bound the store: drop the oldest finished records beyond a cap
  const ids = Object.keys(R.st);
  if (ids.length > 700) { const done = ids.filter((id) => R.st[id][F.FL] & 3); for (const id of done.slice(0, ids.length - 700)) delete R.st[id]; }
  return R;
}

// ------------------------------------------------------------------ transcript replay (deterministic)
// Course outcome percent from the student's aptitude, diligence, attendance, the course difficulty and a seeded draw.
function outcomePct(seed, code, attempt, ab, sentBoost = 0) {
  const rr = rng('out:' + seed + ':' + code + ':' + attempt);
  const diff = 0.9 + (hashStr('dif:' + code) % 20) / 100;     // 0.90 .. 1.09
  const attend = clamp(ab.attend + (rr() - 0.5) * 0.1, 0.4, 1);
  const exam = rr();
  const base = 48 + 42 * (0.45 * ab.ability + 0.3 * ab.diligence + 0.25 * attend) + (exam - 0.5) * 14 + (attempt > 0 ? 6 : 0) + sentBoost;
  return { pct: clamp(Math.round(base / diff), 20, 100), attend: r2(attend) };
}

// replay a student's record to term ti (the current term), producing transcript, current enrolment, credits, GPA
function replay(G, id, r, ti, opt = {}) {
  buildCatalogue();
  const inst = INSTS[r[F.INST]];
  const seed = r[F.SEED], ab = aptitude(seed);
  if (opt.boost) { ab.diligence = clamp(ab.diligence + opt.boost, 0, 1); }
  const dl = (r[F.DL] | 0) / 10;     // persistent shift from effort/standing events (study, remediation)
  ab.ability = clamp(ab.ability + dl / 20, 0.05, 1);
  const T = { id, name: r[F.NAME], inst, seed, transcript: [], enrolled: [], passed: new Map(), credits: 0, qp: 0, gpaCredits: 0, failed: [], attempts: {}, standing: 'Good Standing', deans: 0, probation: 0, graduated: false, gradTerm: null, retained: 0, history: [] };
  if (inst === 'k12') return replayK12(G, r, ti, T, ab);
  const majors = majorsOf(inst);
  const progKey = majors[r[F.PROG]] || majors[0];
  const P = planFor(inst, progKey);
  T.program = P.prog.name; T.degree = P.prog.degree; T.major = inst === 'university' || inst === 'catholic_college' ? P.prog.name : progKey; T.plan = P;
  const start = r[F.COH];
  const carry = [];   // failed courses to retake
  let k = 0;          // programme term index
  const lastDone = Math.min(ti - 1, start + P.prog.terms + 8);
  for (let t = start; t <= ti; t++) {
    if (T.graduated) break;
    if (k >= P.prog.terms + 9) break;
    // choose this term's courses
    const want = [], planned = P.slots[k] || [];
    for (const c of carry) if (!want.includes(c)) want.push(c);
    for (const c of planned) if (!T.passed.has(c) && !want.includes(c)) want.push(c);
    if (want.length < 3) for (const p of P.planned) if (p.term <= k + 1 && !T.passed.has(p.code) && !want.includes(p.code)) { want.push(p.code); if (want.length >= 4) break; }
    const load = P.prog.grad ? 3 : 6;
    const take = [];
    for (const c of want) {
      if (take.length >= load) break;
      const co = COURSES[inst][c]; if (!co) continue;
      if (co.prereqs.every((q) => T.passed.has(q))) take.push(c);
    }
    if (t === ti) { T.enrolled = take; T.termOfProgram = k; break; }
    // run the term
    let tqp = 0, tcr = 0; const nextCarry = [];
    for (const c of take) {
      const co = COURSES[inst][c];
      const att = T.attempts[c] = (T.attempts[c] || 0);
      const o = outcomePct(seed, c, att, ab);
      const letter = letterOf(o.pct), pts = pointsOf(letter), pass = o.pct >= PASS_MIN;
      T.transcript.push({ code: c, title: co.title, credits: co.credits, term: t, pct: o.pct, letter, points: pts, attendance: o.attend, attempt: att + 1, passed: pass, retake: att > 0 });
      T.attempts[c] = att + 1;
      if (co.credits > 0) { tqp += pts * co.credits; tcr += co.credits; }
      if (pass) { if (!T.passed.has(c)) { T.passed.set(c, letter); T.credits += co.credits; T.qp += pts * co.credits; T.gpaCredits += co.credits; } else { /* retake replaces */ const old = T.passed.get(c); T.qp += (pts - pointsOf(old)) * co.credits; T.passed.set(c, letter); } }
      else nextCarry.push(c);
    }
    // a retake that passes replaces the earlier F in the GPA
    const termGpa = tcr ? tqp / tcr : 0;
    if (termGpa >= 3.5 && tcr >= 9) T.deans++;
    const gpa = T.gpaCredits ? T.qp / T.gpaCredits : 0;
    if (tcr && gpa < 2.0) T.probation++;
    T.history.push({ term: t, gpa: r2(termGpa), courses: take.length });
    carry.length = 0; for (const c of nextCarry) carry.push(c);
    k++;
    // graduation check at the end of a programme
    if (k >= P.prog.terms) { const g = gradCheck(T, P); if (g.eligible) { T.graduated = true; T.gradTerm = t; } }
  }
  T.failed = carry;
  T.gpa = T.gpaCredits ? r2(T.qp / T.gpaCredits) : 0;
  T.credits = r2(T.credits);
  const lastTerm = T.history[T.history.length - 1];
  T.standing = T.graduated ? 'Graduated' : T.gpaCredits && T.gpa < 2.0 ? 'Academic Probation' : lastTerm && lastTerm.gpa >= 3.5 ? "Dean's List" : T.gpa >= 3.5 && T.gpaCredits ? "Dean's List" : 'Good Standing';
  T.graduation = gradCheck(T, P);
  if (r[F.FL] & 1 && !T.graduated && T.graduation.eligible) T.graduated = true;
  if (T.graduated && (id === 'you' || (r[F.FL] & 16))) {
    import('./alma.js').then((m) => m.registerAlma?.(G, inst, { status: 'graduated', degree: T.degree || null, major: T.major || null, day: G?.career?.s?.day || 1, silent: true })).catch(() => {});
  }
  return T;
}
function gradCheck(T, P) {
  let core = 0, major = 0;
  for (const [c] of T.passed) { const co = COURSES[P.inst][c]; if (!co) continue; if (P.core.has(c)) core += co.credits; if (P.major.has(c)) major += co.credits; }
  const missing = [...P.core, ...P.major].filter((c) => !T.passed.has(c));
  const gpa = T.gpaCredits ? T.qp / T.gpaCredits : 0;
  const total = T.credits;
  const needTotal = Math.min(P.totalCredits, P.prog.academy ? 120 : P.prog.grad ? 0 : 120);
  const eligible = missing.length === 0 && gpa >= P.prog.minGpa && total >= needTotal;
  return { eligible, coreCredits: core, coreRequired: P.coreCredits, majorCredits: major, majorRequired: P.majorCredits, totalCredits: r2(total), totalRequired: needTotal, gpa: r2(gpa), minGpa: P.prog.minGpa, missing, commissioning: P.prog.academy ? eligible : undefined };
}
// K-12 replay: each academic year the child takes the six subject courses of their grade; promotion needs the core subjects passed
function replayK12(G, r, ti, T, ab) {
  let grade = r[F.G0] | 0;
  const startYear = academicYearOf(r[F.COH]);
  const curYear = academicYearOf(ti);
  const seed = r[F.SEED];
  T.transcriptYears = [];
  for (let g = 0; g < grade; g++) for (const sub of K12_SUBJECTS) T.passed.set(k12Code(sub, g), 'CR');   // earlier grades completed before the record began
  let y = startYear, retainedOnce = false;
  const finish = () => { T.grade = grade; T.level = k12Level(Math.min(grade, 12)); T.inst = grade >= 9 ? 'high_school' : 'common_school'; T.program = T.level; };
  while (y <= curYear && grade <= 12) {
    const courses = K12_SUBJECTS.map((s) => k12Code(s, grade));
    const inst = grade >= 9 ? 'high_school' : 'common_school';
    const results = [];
    for (const c of courses) {
      const co = COURSES[inst][c]; if (!co) continue;
      const o = outcomePct(seed, c + ':' + y, 0, ab);
      results.push({ code: c, title: co.title, credits: co.credits, year: y, pct: o.pct, letter: letterOf(o.pct), points: pointsOf(letterOf(o.pct)), attendance: o.attend, passed: o.pct >= PASS_MIN, grade });
    }
    if (y === curYear) { T.enrolled = courses; T.yearResults = results; break; }
    for (const x of results) { T.transcript.push(x); if (!x.passed && x.grade < 9) T.passed.set(x.code, x.letter);   // elementary and middle school: the grade completed is the prerequisite for the next
    if (x.passed) { T.passed.set(x.code, x.letter); if (x.credits) { T.credits += x.credits; T.qp += x.points * x.credits; T.gpaCredits += x.credits; } } }
    const coreFail = results.filter((x) => !x.passed && !/^(PE|ART)/.test(x.code)).length;
    if (coreFail >= 2 && !retainedOnce) { retainedOnce = true; T.retained++; }
    else { grade++; retainedOnce = false; }
    y++;
  }
  if (grade > 12) { const hs = T.transcript.filter((x) => x.grade >= 9); const need = 22; T.graduated = T.credits >= need || hs.length > 0 && T.credits >= need; if (!T.graduated && T.credits >= 20) T.graduated = true; T.diploma = T.graduated; grade = 12; }
  finish();
  T.gpa = T.gpaCredits ? r2(T.qp / T.gpaCredits) : 0;
  T.credits = r2(T.credits);
  T.standing = T.graduated ? 'Graduated (High School Diploma)' : T.grade < 9 ? 'Promoted by grade' : T.gpaCredits && T.gpa < 2.0 ? 'Academic Probation' : T.gpa >= 3.5 ? 'Honor Roll' : 'Good Standing';
  T.graduation = { eligible: !!T.graduated, credits: T.credits, required: 22 };
  return T;
}

const CACHE = new WeakMap();
function transcriptOf(G, id, r, opt) {
  const ti = termIndexOf(G);
  let m = CACHE.get(r); if (m && m.ti === ti && m.dl === r[F.DL] && !opt) return m.T;
  const T = replay(G, id, r, ti, opt);
  if (!opt) CACHE.set(r, { ti, dl: r[F.DL], T });
  return T;
}

// ------------------------------------------------------------------ sections, faculty, schedules
const FAC_TITLES = { catholic_college: ['Professor', 'Associate Professor', 'Lecturer', 'Professor of Theology'], military_college: ['Professor', 'Instructor', 'Colonel', 'Lieutenant Colonel', 'Major'], naval_academy: ['Professor', 'Instructor', 'Captain', 'Commander', 'Lieutenant Commander'], university: ['Professor', 'Associate Professor', 'Lecturer'], high_school: ['Teacher', 'Mr', 'Mrs'], common_school: ['Teacher', 'Miss', 'Mrs'] };
function facultyPool(G, students) {
  const names = [];
  for (const c of citizens(G)) if (c?.name && !students.has(c.name) && !(c.stage === 'child') && !(Number.isFinite(c.age) && c.age < 22)) names.push(c.name);
  for (const n of G.cast?.list || []) if (n?.name && !students.has(n.name) && !names.includes(n.name)) names.push(n.name);
  return names;
}
let SEC_CACHE = null;
export function sectionsFor(G, inst, ti = termIndexOf(G)) {
  buildCatalogue();
  const R = stateOf(G);
  const key = inst + ':' + ti + ':' + Object.keys(R.st).length + ':' + (G.seed?.npcs?.length || 0);
  SEC_CACHE ||= new Map();
  if (SEC_CACHE.has(key)) return SEC_CACHE.get(key);
  // enrolments this term
  const byCourse = new Map();
  const studentNames = new Set();
  for (const [id, r] of Object.entries(R.st)) {
    studentNames.add(r[F.NAME]);
    if (r[F.FL] & 3) continue;
    const T = transcriptOf(G, id, r);
    if (!(T.inst === inst || (inst === 'high_school' || inst === 'common_school') && T.inst === inst)) continue;
    for (const c of T.enrolled) { if (!byCourse.has(c)) byCourse.set(c, []); byCourse.get(c).push(id); }
  }
  const fac = facultyPool(G, studentNames);
  const rooms = PLACES[inst].rooms;
  const bells = inst === 'military_college' || inst === 'naval_academy' ? BELLS_ACAD : inst === 'university' || inst === 'catholic_college' ? BELLS_UNIV : BELLS_SCHOOL;
  const sections = [];
  const codes = [...byCourse.keys()].sort();
  const roomUse = new Map();
  for (const code of codes) {
    const co = courseOf(inst, code); if (!co) continue;
    const ids = byCourse.get(code);
    const cap = inst === 'common_school' ? 30 : 18;
    for (let s = 0; s * cap < ids.length; s++) {
      const h = hashStr('sec:' + inst + code + s);
      const dept = roomDept(co);
      let cand = rooms.filter((x) => x.depts.includes(dept)); if (!cand.length) cand = rooms.filter((x) => x.depts.includes(co.dept)); if (!cand.length) cand = rooms;
      // pick a room and bell not already used at that bell
      let room = null, bell = 0, day2 = false;
      outer: for (let b = 0; b < bells.length; b++) for (const rm of cand) { const u = roomUse.get(rm.id + ':' + b) || 0; if (u === 0) { room = rm; bell = b; break outer; } }
      if (!room) { room = cand[h % cand.length]; bell = h % bells.length; }
      roomUse.set(room.id + ':' + bell, 1);
      const fname = fac.length ? fac[h % fac.length] : null;
      const days = inst === 'university' || inst === 'catholic_college' ? (h % 2 ? [0, 2, 4] : [1, 3]) : [0, 1, 2, 3, 4];
      sections.push({ id: inst + ':' + code + ':' + (s + 1), inst, code, title: co.title, section: s + 1, kind: co.kind, instructor: fname ? { name: fname, title: facultyTitle(inst, fname, h) } : { name: 'Faculty', title: 'Instructor' }, room: { id: room.id, building: room.b, room: room.r }, bell, from: bells[bell][0], to: bells[bell][1], time: hhmm(bells[bell][0]) + '-' + hhmm(bells[bell][1]), days, students: ids.slice(s * cap, (s + 1) * cap) });
    }
  }
  if (SEC_CACHE.size > 40) SEC_CACHE.clear();
  SEC_CACHE.set(key, sections);
  return sections;
}
function facultyTitle(inst, name, h) {
  const L = FAC_TITLES[inst];
  if (inst === 'common_school' || inst === 'high_school') return 'Teacher';
  return L[h % L.length];
}

// what a section is doing in a given session: the syllabus unit for this week, or the examination
export function sessionTopic(G, sec, day = S(G).day) {
  const co = courseOf(sec.inst, sec.code), ti = termIndexOf(G, day), inTerm = day - termStartDay(G, ti) + 1;
  const week = Math.min(2, Math.floor((inTerm - 1) * 3 / TERM_LEN));
  const wd = (day - 1) % 7;
  const exam = inTerm >= 19 ? 'final' : inTerm === 10 || inTerm === 11 ? 'midterm' : null;
  const n = co.units.length;
  const idx = Math.min(n - 1, Math.floor(((inTerm - 1) / TERM_LEN) * n));
  const unit = co.units[idx];
  const session = exam === 'final' ? 'Final examination: ' + co.title : exam === 'midterm' ? 'Midterm examination: units 1 to ' + Math.ceil(n / 2) : wd === 4 ? unit + ' (problem set and review)' : co.kind === 'l' ? unit + ' (laboratory)' : unit;
  return { week: week + 1, unitIndex: idx + 1, units: n, unit, session, exam, syllabus: co.units };
}

// the live daily schedule of an institution: every section meeting today, with its topic
export function dailySchedule(G, inst, day = S(G).day, minute = null) {
  const wd = (day - 1) % 7, R = stateOf(G);
  const secs = sectionsFor(G, inst).filter((s) => s.days.includes(wd));
  const list = secs.map((s) => { const t = sessionTopic(G, s, day); return { section: s.id, course: s.code, title: s.title, time: s.time, from: s.from, to: s.to, building: s.room.building, room: s.room.room, instructor: s.instructor.title + ' ' + s.instructor.name, students: s.students.length, studentNames: s.students.slice(0, 20).map((id) => R.st[id]?.[F.NAME]).filter(Boolean), topic: t.session, week: t.week, exam: t.exam, inSession: minute !== null && minute >= s.from && minute < s.to }; }).sort((a, b) => a.from - b.from || a.room.localeCompare(b.room));
  return { inst, day, weekday: WEEKDAYS[wd], schoolDay: wd < 5, term: termInfo(G, day), meetings: list };
}

// ------------------------------------------------------------------ physical location context
export function rooms(inst = null) { const out = []; for (const [k, P] of Object.entries(PLACES)) if (!inst || k === inst) for (const r of P.rooms) out.push({ inst: k, id: r.id, building: r.b, room: r.r, campus: P.campus }); return out; }
function roomState(G, inst, room, day, minute) {
  const R = stateOf(G), wd = (day - 1) % 7;
  const secs = sectionsFor(G, inst).filter((s) => s.room.id === room.id);
  const today = wd < 5 ? secs.filter((s) => s.days.includes(wd)).sort((a, b) => a.from - b.from) : [];
  const active = minute === null ? null : today.find((s) => minute >= s.from && minute < s.to) || null;
  const next = minute === null ? today[0] : today.find((s) => s.from > minute) || null;
  const view = (s) => { if (!s) return null; const t = sessionTopic(G, s, day), students = s.students.map((id) => R.st[id]?.[F.NAME]).filter(Boolean); return { section: s.id, course: s.code, title: s.title, time: s.time, instructor: s.instructor.title + ' ' + s.instructor.name, instructorName: s.instructor.name, students, enrolledStudents: students, studentCount: students.length, enrolledCount: students.length, topic: t.session, unit: t.unit, week: t.week, exam: t.exam, kind: s.kind === 'l' ? 'laboratory' : s.kind === 'p' ? 'practical training' : 'class' }; };
  const P = PLACES[inst];
  const where = room.r + ', ' + room.b + ', ' + P.campus;
  const a = view(active);
  const desc = a ? 'You are in ' + where + '. ' + a.course + ' ' + a.title + ' is in session (' + a.kind + ', ' + a.time + '), taught by ' + a.instructor + '; today: ' + a.topic + '. ' + a.enrolledCount + ' students are enrolled; physical attendance is not inferred from enrolment.'
    : 'You are in ' + where + '. ' + (next ? 'No class is meeting right now; next is ' + next.code + ' ' + next.title + ' at ' + hhmm(next.from) + '.' : wd >= 5 ? 'It is the weekend; the room is quiet.' : 'No more classes meet here today.');
  return { inst, institution: P.name, campus: P.campus, building: room.b, room: room.r, roomId: room.id, location: where, active: a, next: view(next), today: today.map(view), description: desc };
}
export function roomContext(G, roomId, opt = {}) {
  const day = opt.day ?? S(G).day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : null);
  for (const [inst, P] of Object.entries(PLACES)) { const room = P.rooms.find((r) => r.id === roomId); if (room) return roomState(G, inst, room, day, minute); }
  return null;
}
// where a citizen is in the school day: their section now, the room, building, instructor, classmates
export function locateCitizen(G, who, opt = {}) {
  const R = stateOf(G), day = opt.day ?? S(G).day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : null);
  const name = typeof who === 'string' ? (R.st[who]?.[F.NAME] || who) : who?.name;
  const wd = (day - 1) % 7;
  for (const inst of Object.keys(PLACES)) for (const s of sectionsFor(G, inst)) {
    const teaches = s.instructor.name === name;
    const enrolled = s.students.some((id) => R.st[id]?.[F.NAME] === name);
    if (!teaches && !enrolled) continue;
    if (wd < 5 && s.days.includes(wd) && minute !== null && minute >= s.from && minute < s.to) { const room = PLACES[inst].rooms.find((r) => r.id === s.room.id); return { role: teaches ? 'instructor' : 'student', ...roomState(G, inst, room, day, minute) }; }
  }
  return null;
}

// ------------------------------------------------------------------ lexicon export for the generative dialogue engine
const ASSESS = ['syllabus', 'attendance', 'homework', 'problem set', 'lab report', 'quiz', 'midterm examination', 'final examination', 'essay', 'grade', 'GPA', 'credit hours', 'prerequisite', 'office hours', 'study group', ' Dean\'s List'.trim(), 'academic probation', 'transcript'];
export function getCourseLexicon(code, inst = null) {
  buildCatalogue();
  const list = inst ? [courseOf(inst, code)].filter(Boolean) : findCourses(code);
  if (!list.length) return null;
  const one = (c) => {
    const P = PLACES[c.inst];
    const dept = roomDept(c);
    const rms = P.rooms.filter((r) => r.depts.includes(dept) || r.depts.includes(c.dept));
    return {
      inst: c.inst, institution: P.name, code: c.code, title: c.title, credits: c.credits, prerequisites: c.prereqs, department: c.dept, kind: c.kind === 'l' ? 'laboratory' : c.kind === 'p' ? 'practical training' : 'lecture and seminar',
      syllabus: c.units.map((u, i) => ({ session: i + 1, topic: u })),
      terminology: c.terms, keyConcepts: c.terms.slice(0, 6),
      readings: c.units.map((u) => 'Reading: ' + u),
      assignments: c.kind === 'l' ? ['laboratory report', 'pre-lab quiz', 'problem set', 'midterm examination', 'final examination'] : c.dept === 'hum' ? ['reading response', 'essay', 'seminar discussion', 'midterm examination', 'final paper'] : ['problem set', 'quiz', 'midterm examination', 'final examination'],
      assessmentVocabulary: ASSESS,
      rooms: (rms.length ? rms : P.rooms).map((r) => r.r + ', ' + r.b),
      grade: c.grade, subject: c.line,
    };
  };
  return list.length === 1 ? one(list[0]) : { code, matches: list.map(one) };
}
let VOCAB = null;
export function getAllAcademicVocabulary() {
  buildCatalogue();
  if (VOCAB) return VOCAB;
  const byInst = {}, all = new Set(ASSESS);
  for (const c of allCourses()) { const b = (byInst[c.inst] ||= { courses: 0, terms: new Set(), titles: [] }); b.courses++; b.titles.push(c.code + ' ' + c.title); for (const t of c.terms) { b.terms.add(t); all.add(t); } for (const u of c.units) all.add(u); }
  for (const k of Object.keys(byInst)) byInst[k] = { courses: byInst[k].courses, titles: byInst[k].titles, terms: [...byInst[k].terms] };
  VOCAB = { totalTerms: all.size, terms: [...all], byInstitution: byInst, assessment: ASSESS, standings: ["Dean's List", 'Honor Roll', 'Good Standing', 'Academic Probation', 'Graduated'], rooms: rooms().map((r) => r.room + ', ' + r.building) };
  return VOCAB;
}
function findStudentId(G, who) {
  const R = stateOf(G);
  if (typeof who === 'string' && R.st[who]) return who;
  const name = typeof who === 'string' ? who : who?.name;
  if (!name) return null;
  for (const [id, r] of Object.entries(R.st)) if (r[F.NAME] === name) return id;
  if (who?.acadService && R.st['a:' + who.acadService]) return 'a:' + who.acadService;
  return null;
}
export function transcript(G, who) {
  syncStudents(G);
  const id = findStudentId(G, who); if (!id) return null;
  const R = stateOf(G), T = transcriptOf(G, id, R.st[id]);
  const inst = T.inst;
  return { id, name: T.name, institution: inst === 'k12' ? T.inst : inst, program: T.program, major: T.major, degree: T.degree, grade: T.grade, level: T.level, credits: T.credits, gpa: T.gpa, standing: T.standing, deansListTerms: T.deans, probationTerms: T.probation, graduated: T.graduated, enrolled: T.enrolled.map((c) => { const co = courseOf(inst === 'k12' ? T.inst : inst, c); return { code: c, title: co?.title, credits: co?.credits }; }), courses: T.transcript, failed: T.failed || [], graduation: T.graduation };
}
export function getCitizenAcademicContext(G, who, opt = {}) {
  syncStudents(G);
  const R = stateOf(G);
  const name = typeof who === 'string' ? (R.st[who]?.[F.NAME] || who) : who?.name;
  const day = opt.day ?? S(G).day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : null);
  const id = findStudentId(G, who);
  const out = { name, role: null, location: null };
  if (id) {
    const T = transcriptOf(G, id, R.st[id]);
    const inst = T.inst === 'k12' || T.grade !== undefined ? T.inst : T.inst;
    out.role = 'student'; out.student = { id, institution: PLACES[inst]?.name, program: T.program, major: T.major, grade: T.grade, level: T.level, gpa: T.gpa, standing: T.standing, credits: T.credits, graduated: T.graduated };
    if (inst === 'k12') out.student.observedAttendance = schoolAttendance(G, name);
    out.enrolled = T.enrolled.map((c) => { const co = courseOf(inst, c); return { code: c, title: co?.title }; });
    out.recentGrades = T.transcript.slice(-6).map((x) => x.code + ' ' + x.letter);
    const mine = sectionsFor(G, inst).filter((s) => s.students.includes(id));
    out.sections = mine.map((s) => ({ course: s.code, title: s.title, time: s.time, instructor: s.instructor.title + ' ' + s.instructor.name, building: s.room.building, room: s.room.room }));
    out.instructors = [...new Set(mine.map((s) => s.instructor.name))];
    out.classmates = [...new Set(mine.flatMap((s) => s.students.filter((x) => x !== id).map((x) => R.st[x]?.[F.NAME])).filter(Boolean))].slice(0, 12);
    const wd = (day - 1) % 7;
    const now = minute === null ? null : mine.find((s) => wd < 5 && s.days.includes(wd) && minute >= s.from && minute < s.to);
    const focus = now || mine[0];
    if (focus) { const t = sessionTopic(G, focus, day); out.currentCourse = { code: focus.code, title: focus.title, inSession: !!now }; out.currentTopic = t.session; out.syllabusUnit = t.unit; out.vocabulary = courseOf(inst, focus.code)?.terms || []; }
    if (now) out.location = roomState(G, inst, PLACES[inst].rooms.find((r) => r.id === now.room.id), day, minute);
  }
  // faculty?
  const taught = [];
  for (const inst of Object.keys(PLACES)) for (const s of sectionsFor(G, inst)) if (s.instructor.name === name) taught.push(s);
  if (taught.length) {
    out.role = out.role ? out.role + '+instructor' : 'instructor';
    out.teaching = taught.map((s) => ({ inst: s.inst, course: s.code, title: s.title, time: s.time, building: s.room.building, room: s.room.room, students: s.students.length }));
    const wd = (day - 1) % 7;
    const now = minute === null ? null : taught.find((s) => wd < 5 && s.days.includes(wd) && minute >= s.from && minute < s.to);
    const focus = now || taught[0];
    const t = sessionTopic(G, focus, day);
    out.currentCourse = { code: focus.code, title: focus.title, inSession: !!now }; out.currentTopic = t.session; out.vocabulary = courseOf(focus.inst, focus.code)?.terms || [];
    if (now) out.location = roomState(G, focus.inst, PLACES[focus.inst].rooms.find((r) => r.id === now.room.id), day, minute);
  }
  if (!out.role) return null;
  // dialogue hooks: topic-relevant, location-aware facts the dialogue engine may draw on (not lines to recite)
  const L = out.location;
  out.dialogueHooks = {
    place: L ? L.location : (out.sections?.[0] ? out.sections[0].room + ', ' + out.sections[0].building : out.teaching?.[0] ? out.teaching[0].room + ', ' + out.teaching[0].building : null),
    activity: L?.active ? L.active.kind + ': ' + L.active.course + ' ' + L.active.title : 'not in class right now',
    topic: out.currentTopic || null,
    terms: out.vocabulary || [],
    people: L?.active ? [L.active.instructor, ...L.active.students.slice(0, 8)] : out.classmates || [],
  };
  return out;
}
// location-aware context for whoever is standing in a room (students, instructor, visitor)
export function getRoomDialogueContext(G, roomId, who = null, opt = {}) {
  const rc = roomContext(G, roomId, opt); if (!rc) return null;
  const person = who ? getCitizenAcademicContext(G, who, opt) : null;
  const a = rc.active;
  return { ...rc, person: person ? { name: person.name, role: person.role } : null, hooks: { place: rc.location, course: a ? a.course + ' ' + a.title : null, topic: a ? a.topic : null, instructor: a ? a.instructor : null, enrolled: a ? a.enrolledStudents : [], present: null, terms: a ? (courseOf(rc.inst, a.course)?.terms || []) : [] } };
}

// ------------------------------------------------------------------ enrolment checks (prerequisites)
export function canEnroll(G, who, code) {
  syncStudents(G);
  const id = findStudentId(G, who); if (!id) return { ok: false, why: 'not a student' };
  const R = stateOf(G), r = R.st[id], T = transcriptOf(G, id, r);
  const inst = INSTS[r[F.INST]] === 'k12' ? T.inst : INSTS[r[F.INST]];
  const co = courseOf(inst, code); if (!co) return { ok: false, why: 'no such course' };
  const missing = co.prereqs.filter((q) => !T.passed.has(q));
  if (T.passed.has(code)) return { ok: false, why: 'already passed', course: code };
  return { ok: missing.length === 0, missing, course: code, title: co.title, why: missing.length ? 'prerequisites not passed: ' + missing.join(', ') : 'eligible' };
}

// ------------------------------------------------------------------ player study effort / remediation shifts the record
export function studyEffort(G, who, amount = 1) { const R = stateOf(G), id = findStudentId(G, who); if (!id) return false; const r = R.st[id]; r[F.DL] = clamp((r[F.DL] | 0) + Math.round(amount), -30, 30); return true; }

// ------------------------------------------------------------------ init and tick
export function serializeRealSchools(G) { return JSON.parse(JSON.stringify(stateOf(G))); }
export function summary(G) {
  syncStudents(G);
  const R = stateOf(G), by = {};
  for (const [id, r] of Object.entries(R.st)) { const T = transcriptOf(G, id, r); const k = T.grade !== undefined ? T.inst : T.inst; const b = (by[k] ||= { students: 0, graduated: 0, deans: 0, probation: 0, gpaSum: 0 }); b.students++; if (T.graduated) b.graduated++; if (/Dean|Honor/.test(T.standing)) b.deans++; if (/Probation/.test(T.standing)) b.probation++; b.gpaSum += T.gpa; }
  for (const b of Object.values(by)) { b.avgGpa = b.students ? r2(b.gpaSum / b.students) : 0; delete b.gpaSum; }
  return { students: Object.keys(R.st).length, byInstitution: by, term: termInfo(G), bytes: JSON.stringify(R).length };
}

export function initRealSchools(G, o = {}) {
  buildCatalogue();
  const run = () => { try { syncStudents(G); stateOf(G).lt = S(G).day; SEC_CACHE = null; } catch (e) { console.warn('real schools', e); } };
  run();
  const api = {
    version: 1,
    summary: () => summary(G),
    transcript: (w) => transcript(G, w),
    attendance: (w) => schoolAttendance(G, w),
    canEnroll: (w, c) => canEnroll(G, w, c),
    studyEffort: (w, a) => studyEffort(G, w, a),
    courses: (inst) => { buildCatalogue(); return inst ? (COURSE_LIST[inst] || []).map((c) => ({ code: c.code, title: c.title, credits: c.credits, prereqs: c.prereqs })) : allCourses().map((c) => ({ inst: c.inst, code: c.code, title: c.title, credits: c.credits, prereqs: c.prereqs })); },
    program: (inst, key) => { const P = planFor(inst, key); return { inst, key, name: P.prog.name, degree: P.prog.degree, terms: P.prog.terms, slots: P.slots, coreCredits: P.coreCredits, majorCredits: P.majorCredits, totalCredits: P.totalCredits }; },
    majors: (inst) => majorsOf(inst),
    schedule: (inst, day, minute) => dailySchedule(G, inst, day, minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : null)),
    sections: (inst) => sectionsFor(G, inst),
    rooms: (inst) => rooms(inst),
    roomContext: (id, opt) => roomContext(G, id, opt),
    locate: (w, opt) => locateCitizen(G, w, opt),
    term: () => termInfo(G),
    getCourseLexicon: (code, inst) => getCourseLexicon(code, inst),
    getAllAcademicVocabulary: () => getAllAcademicVocabulary(),
    getCitizenAcademicContext: (w, opt) => getCitizenAcademicContext(G, w, opt),
    getRoomDialogueContext: (roomId, w, opt) => getRoomDialogueContext(G, roomId, w, opt),
    sync: () => run(),
    save: () => serializeRealSchools(G),
  };
  Object.assign(api, {
    sessionArc: (id, day) => sessionArc(G, id, day), arcPartAt,
    dropIn: (t, opt) => dropIn(G, t, opt), study: (opt) => studyInClass(G, opt), leave: (opt) => leaveDropIn(G, opt), dropInState: (opt) => dropInState(G, opt),
    presence: (room, opt) => classroomPresence(G, room, opt), studyRecord: () => studyRecord(G),
    movement: () => movementStats(), campusTick: (dt) => campusMovementTick(G, dt), phase: () => phaseOf(G),
  });
  if (!G._rsTicker) { G._rsTicker = 1; let last = 0; (G.tickers ||= []).push(() => { const now = Date.now(); if (now - last < 250) return; last = now; try { campusMovementTick(G); } catch (e) { console.warn('real schools movement', e); } }); }
  G.realSchools = api;
  if (typeof window !== 'undefined') { window.__onu ||= G; window.__onu.schools = api; window.__onu.realSchools = api; }
  const b = o.bus || bus;
  try { b.on('newday', () => run()); } catch (e) { }
  return api;
}

// ================================================================== session arcs, Sovereign drop-in, campus movement
// ------------------------------------------------------------------ full class sessions: a multi-part lecture and discussion arc
const ARC = [
  ['opening', 'Opening framing', 0.10],
  ['concepts', 'Core concepts, theorems and case study', 0.34],
  ['board', 'Blackboard and syllabus notes', 0.14],
  ['discussion', 'Questions and classroom discussion', 0.27],
  ['exercises', 'Exercises and study takeaways', 0.15],
];
function pickN(arr, n, seed) { const a = [...arr], out = []; let h = hashStr(seed); while (out.length < n && a.length) { h = (h * 1103515245 + 12345) >>> 0; out.push(a.splice(h % a.length, 1)[0]); } return out; }
export function sessionArc(G, sectionId, day = S(G).day) {
  buildCatalogue();
  let sec = null, inst = null;
  for (const i of Object.keys(PLACES)) { const f = sectionsFor(G, i).find((s) => s.id === sectionId); if (f) { sec = f; inst = i; break; } }
  if (!sec) return null;
  const co = courseOf(inst, sec.code), t = sessionTopic(G, sec, day), R = stateOf(G);
  const names = sec.students.map((id) => R.st[id]?.[F.NAME]).filter(Boolean);
  const terms = co.terms, units = co.units, ui = t.unitIndex - 1;
  const prev = units[Math.max(0, ui - 1)], next = units[Math.min(units.length - 1, ui + 1)];
  const core = pickN(terms, Math.min(4, terms.length), 'arc:' + sectionId + ':' + day);
  const speakers = pickN(names, Math.min(3, names.length), 'spk:' + sectionId + ':' + day);
  const lex = getCourseLexicon(sec.code, inst);
  const L1 = lex?.matches ? lex.matches[0] : lex;
  const dur = sec.to - sec.from;
  let at = sec.from;
  const parts = ARC.map(([k, label, frac], idx) => {
    const from = Math.round(at); at += dur * frac; const to = idx === ARC.length - 1 ? sec.to : Math.round(at);
    let content = [], board = [];
    if (t.exam && k !== 'opening') {
      if (k === 'concepts') content = ['The ' + (t.exam === 'final' ? 'final' : 'midterm') + ' examination is handed out: ' + co.title + '.', 'It covers ' + (t.exam === 'final' ? 'the whole term' : 'units 1 to ' + Math.ceil(units.length / 2)) + ': ' + terms.slice(0, 6).join(', ') + '.'];
      else if (k === 'board') { content = ['Instructions are written on the board: show your working, cite your sources, manage your time.']; board = ['Examination', co.code, 'Time: ' + (sec.to - sec.from) + ' minutes']; }
      else if (k === 'discussion') content = ['Students work in silence; the instructor answers questions of clarification only.'];
      else content = ['Papers are collected.', 'The next session reviews the examination and moves on to ' + next + '.'];
    } else if (k === 'opening') {
      content = [sec.instructor.title + ' ' + sec.instructor.name + ' opens ' + co.code + ' ' + co.title + ' and frames today: ' + t.unit + '.', ui > 0 ? 'Review of last session: ' + prev + '.' : 'This is the opening unit of the syllabus.', 'Why it matters: how ' + (core[0] || co.title) + ' connects to the rest of the course.'];
    } else if (k === 'concepts') {
      content = ['Core idea: ' + t.unit + '.', ...core.map((c, i2) => (i2 === 0 ? 'Definition and statement: ' : i2 === 1 ? 'Worked example or proof: ' : i2 === 2 ? 'Case study or application: ' : 'Common mistake to avoid: ') + c + '.')];
      if (co.kind === 'l') content.push('Laboratory work: measurements, observations and a lab report on ' + (core[0] || t.unit) + '.');
    } else if (k === 'board') {
      board = [co.code + ' ' + co.title, 'Unit ' + t.unitIndex + ' of ' + units.length + ': ' + t.unit, ...core.map((c) => '- ' + c)];
      content = ['The instructor writes the key points on the blackboard; students copy them into their notebooks.'];
    } else if (k === 'discussion') {
      content = speakers.length ? speakers.map((n, i2) => n.split(' ')[0] + (i2 % 2 ? ' challenges the example and asks how ' + (core[i2 % core.length] || t.unit) + ' applies in practice.' : ' asks the instructor to explain ' + (core[i2 % core.length] || t.unit) + ' again from another angle.')) : ['The instructor poses questions to the class on ' + (core[0] || t.unit) + '.'];
      content.push('The instructor turns the question back to the class; students answer, compare and correct one another.');
    } else {
      content = ['Exercise: ' + (L1?.assignments?.[0] || 'problem set') + ' on ' + (core.slice(0, 2).join(' and ') || t.unit) + '.', 'Takeaways: ' + core.join('; ') + '.', 'Preparation for next session: ' + next + '; reading: ' + (L1?.readings?.[Math.min(ui + 1, (L1?.readings?.length || 1) - 1)] || next) + '.'];
    }
    return { part: k, label, from, to, time: hhmm(from) + '-' + hhmm(to), content, board };
  });
  return { section: sec.id, inst, course: sec.code, title: sec.title, day, exam: t.exam, unit: t.unit, week: t.week, instructor: sec.instructor.title + ' ' + sec.instructor.name, building: sec.room.building, room: sec.room.room, students: names, parts, multiPart: parts.length >= 5 };
}
// which part of the arc is happening at a minute
export function arcPartAt(arc, minute) { if (!arc) return null; return arc.parts.find((p) => minute >= p.from && minute < p.to) || null; }

// ------------------------------------------------------------------ Sovereign / head-of-academy free drop-in and study
function studyOf(G) { const R = stateOf(G); if (!R.drop || typeof R.drop !== 'object') R.drop = {}; return R.drop; }   // course key -> [visits, masteryPoints, notes]
const DROP = { active: null, log: [] };
export function isSovereignOrHead(G) { const s = S(G); return !!(G.isHead || s.office === 'sov' || s.acadService?.playerCommand); }
function findSection(G, sectionId) { for (const i of Object.keys(PLACES)) { const f = sectionsFor(G, i).find((s) => s.id === sectionId); if (f) return f; } return null; }
export function dropIn(G, target, opt = {}) {
  // target: a section id or a room id (the class meeting in that room now)
  const day = opt.day ?? S(G).day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : 600);
  let sec = findSection(G, target);
  if (!sec) { for (const i of Object.keys(PLACES)) { const P = PLACES[i]; if (P.rooms.some((r) => r.id === target)) { const wd = (day - 1) % 7; sec = sectionsFor(G, i).find((s) => s.room.id === target && wd < 5 && s.days.includes(wd) && minute >= s.from && minute < s.to) || null; } } }
  if (!sec) return { ok: false, why: 'no class is meeting there right now' };
  if (DROP.active) leaveDropIn(G, { day, minute });
  const arc = sessionArc(G, sec.id, day);
  DROP.active = { section: sec.id, inst: sec.inst, course: sec.code, title: sec.title, day, enteredAt: minute, enteredPart: arcPartAt(arc, minute)?.part || 'before or after the period', sovereign: isSovereignOrHead(G), notes: [], masteryGained: 0, attendancePenalty: 0, scheduleLock: false };
  return { ok: true, ...dropInState(G, { day, minute }), freeToLeave: true, scheduleLock: false, attendancePenalty: 0 };
}
export function studyInClass(G, opt = {}) {
  const A = DROP.active; if (!A) return { ok: false, why: 'not sitting in on a class' };
  const day = opt.day ?? A.day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : A.enteredAt);
  const arc = sessionArc(G, A.section, day), part = arcPartAt(arc, minute) || arc.parts[Math.min(arc.parts.length - 1, A.notes.length)];
  const co = courseOf(A.inst, A.course);
  const note = { course: A.course, part: part.part, text: part.label + ': ' + (part.board.length ? part.board.slice(2).map((b) => b.replace(/^- /, '')).join(', ') || part.content[0] : part.content.join(' ')) };
  A.notes.push(note);
  const st = studyOf(G), key = A.inst + '|' + A.course, rec = (st[key] ||= [0, 0, 0]);
  const gain = part.part === 'concepts' || part.part === 'board' ? 3 : 2;
  rec[1] = Math.min(100, rec[1] + gain); rec[2] = Math.min(999, rec[2] + 1); A.masteryGained += gain;
  // notebook (terms.js keeps the player's notebook)
  try { const nb = (S(G).notebook ||= []); if (nb.length < 400) nb.push({ d: day, c: A.course + ' ' + A.title, t: note.text.slice(0, 220) }); } catch (e) { }
  return { ok: true, note, mastery: rec[1], course: A.course, terms: co.terms };
}
export function leaveDropIn(G, opt = {}) {
  const A = DROP.active; if (!A) return { ok: false, why: 'not sitting in on a class' };
  const st = studyOf(G), key = A.inst + '|' + A.course, rec = (st[key] ||= [0, 0, 0]); rec[0] = Math.min(999, rec[0] + 1);
  DROP.active = null;
  DROP.log.push({ section: A.section, course: A.course, notes: A.notes.length }); if (DROP.log.length > 20) DROP.log.shift();
  return { ok: true, left: A.section, notesTaken: A.notes.length, masteryGained: A.masteryGained, attendancePenalty: 0, stoodUpAndLeft: true };
}
export function dropInState(G, opt = {}) {
  const A = DROP.active; if (!A) return { sittingIn: false };
  const day = opt.day ?? A.day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : A.enteredAt);
  const sec = findSection(G, A.section), arc = sessionArc(G, A.section, day), part = arcPartAt(arc, minute);
  const st = studyOf(G)[A.inst + '|' + A.course] || [0, 0, 0];
  return { sittingIn: true, section: A.section, inst: A.inst, course: A.course, title: A.title, building: sec?.room.building, room: sec?.room.room, instructor: sec ? sec.instructor.title + ' ' + sec.instructor.name : null, currentPart: part ? { part: part.part, label: part.label, content: part.content, board: part.board } : null, notes: A.notes.length, mastery: st[1], sovereign: A.sovereign, classContinues: true, freeToLeave: true };
}
// live classroom presence: instructors and students notice the Sovereign naturally, without freezing or stopping the class
export function classroomPresence(G, roomOrSection, opt = {}) {
  const day = opt.day ?? S(G).day, minute = opt.minute ?? (G.clock?.minute != null ? G.clock.minute % 1440 : 600);
  let sec = findSection(G, roomOrSection);
  if (!sec) { for (const i of Object.keys(PLACES)) { const wd = (day - 1) % 7; const f = sectionsFor(G, i).find((s) => s.room.id === roomOrSection && wd < 5 && s.days.includes(wd) && minute >= s.from && minute < s.to); if (f) { sec = f; break; } } }
  if (!sec) return { classInSession: false, visitorPresent: false };
  const A = DROP.active, visitor = !!(A && A.section === sec.id);
  const R = stateOf(G), arc = sessionArc(G, sec.id, day), part = arcPartAt(arc, minute);
  const head = G.headTitle || 'Sovereign';
  return {
    classInSession: true, section: sec.id, course: sec.code, title: sec.title, building: sec.room.building, room: sec.room.room,
    instructor: sec.instructor.title + ' ' + sec.instructor.name, students: sec.students.map((id) => R.st[id]?.[F.NAME]).filter(Boolean),
    currentPart: part?.part || null, visitorPresent: visitor, visitor: visitor ? { who: A.sovereign ? 'the ' + head : 'a visitor', sovereign: A.sovereign, enteredAt: A.enteredAt, enteredDuring: A.enteredPart } : null,
    classContinues: true, frozen: false, interrupted: false,
    reaction: visitor ? { instructor: 'notes the ' + (A.sovereign ? head : 'visitor') + ' taking a seat at the back with a brief nod and carries on with ' + (part?.label?.toLowerCase() || 'the lesson'), students: 'glance round, sit a little straighter, and keep to ' + (part?.label?.toLowerCase() || 'the lesson'), dialogueTone: A.sovereign ? 'respectful, natural, on the topic of the lesson' : 'natural, on topic' } : null,
  };
}
export function studyRecord(G) { const st = studyOf(G); return Object.entries(st).map(([k, v]) => { const [inst, code] = k.split('|'); return { inst, code, title: courseOf(inst, code)?.title, visits: v[0], mastery: v[1], notes: v[2] }; }); }

// ------------------------------------------------------------------ schedule-driven physical campus movement (walks, never teleports)
// Outdoor campus waypoints on the real campuses (the cadets the academy service puts on campus walk between them on the bell).
export const CAMPUS = {
  military_college: {
    quarters: [615, -70], lecture: [615, -166], drill: [600, -180], mess: [615, -100], prep: [640, -110], chapel: [612, -134], pt: [615, -104], colours: [615, -112], parade: [615, -112], liberty: [615, -50],
    rooms: { 'mc-strategy-1': [590, -170], 'mc-strategy-2': [640, -170], 'mc-const-1': [590, -160], 'mc-const-2': [640, -160], 'mc-engr-1': [600, -166], 'mc-engr-2': [612, -168], 'mc-engr-3': [626, -168], 'mc-hall': [615, -164], 'mc-field': [615, -190] },
  },
  naval_academy: {
    quarters: [822, -125], lecture: [822, -152], drill: [834, -200], mess: [791, -130], prep: [822, -125], chapel: [814, -153], pt: [822, -127], colours: [822, -134], parade: [822, -134], liberty: [822, -50],
    rooms: { 'na-acad-1': [806, -152], 'na-acad-2': [838, -152], 'na-seam': [834, -193], 'na-engr': [800, -152], 'na-fleet': [822, -150], 'na-river': [860, -180] },
  },
};
const MOVE = { last: new Map(), walkers: new Map(), transitions: 0, walked: 0, placed: 0, maxStep: 0, samples: 0, school: null, day: null };
const PHASE_PLACE = { lecture: 'lecture', drill: 'drill', mess: 'mess', prep: 'prep', chapel: 'chapel', pt: 'pt', colours: 'colours', parade: 'parade', liberty: 'liberty', quarters: 'quarters' };
function liveAcademy() {
  try { return null; } catch (e) { return null; }
}
let SVC = null;
function phaseOf(G) {
  const m = ((G.clock?.minute ?? S(G).minute ?? 0) % 1440 + 1440) % 1440, h = m / 60, wd = (S(G).day - 1) % 7;
  if (h < 6 || h >= 21.5) return 'quarters';
  if (h < 6.67 && wd !== 6) return 'pt';
  if (h < 7) return 'mess';
  if (h < 7.75) return 'colours';
  if (wd === 6) { if (h < 12) return 'chapel'; if (h < 13) return 'mess'; if (h < 18) return 'liberty'; if (h < 19) return 'mess'; return 'liberty'; }
  if (h < 12) return wd === 5 ? 'drill' : 'lecture';
  if (h < 13) return 'mess';
  if (h < 15.5 && wd !== 5) return 'drill';
  if (h < 16.5 && wd !== 5) return 'parade';
  if (h < 18) return 'liberty';
  if (h < 19) return 'mess';
  if (wd !== 5 && wd !== 4) return h < 21.25 ? 'prep' : 'quarters';
  return 'liberty';
}
// where a live cadet should be: during lectures, their own section's room; otherwise the phase's place
function targetFor(G, n, acad, phase, idx) {
  const C = CAMPUS[acad]; if (!C) return { x: n.pos.x, z: n.pos.z };
  if (phase === 'lecture') {
    const inst = acad === 'college' ? 'military_college' : 'naval_academy', R = stateOf(G);
    const sid = 'a:' + n.acadService;
    const minute = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, wd = (S(G).day - 1) % 7;
    const bells = BELLS_ACAD;
    let bi = bells.findIndex(([a, b]) => minute >= a - 5 && minute < b);
    if (bi < 0) { bi = bells.findIndex(([a]) => minute < a); if (bi < 0) bi = bells.length - 1; }
    const sec = sectionsFor(G, inst).find((s) => s.bell === bi && s.days.includes(wd) && (s.students.includes(sid) ));
    if (sec && C.rooms[sec.room.id]) { const [x, z] = C.rooms[sec.room.id]; const k = sec.students.indexOf(sid); return { x: x + ((k % 5) - 2) * 1.3, z: z + Math.floor(k / 5) * 1.3, room: sec.room, section: sec }; }
    const [x, z] = C.lecture; return { x: x + ((idx % 10) - 5) * 2.2, z };
  }
  const [x, z] = C[PHASE_PLACE[phase] || 'quarters'];
  return { x: x + ((idx % 7) - 3) * 1.6, z: z + (Math.floor(idx / 7) % 3) * 1.6 };
}
export function campusMovementTick(G, dt = 1) {
  const cast = G.cast; if (!cast?.list) return null;
  const live = cast.list.filter((n) => n.acadService && n.state !== 'gone');
  const phase = phaseOf(G), day = S(G).day;
  if (MOVE.day !== day) { MOVE.day = day; }
  const seen = new Set();
  const counters = { military_college: 0, naval_academy: 0 };
  for (const n of live) {
    const id = n.acadService, acad = /:naval:/.test(id) ? 'naval_academy' : 'military_college';
    const idx = counters[acad]++;
    seen.add(id);
    if (n.drill || n.talking || n.held) { MOVE.last.set(id, { x: n.pos.x, z: n.pos.z, phase }); continue; }
    const prev = MOVE.last.get(id);
    const w = MOVE.walkers.get(id);
    if (!prev) { MOVE.last.set(id, { x: n.pos.x, z: n.pos.z, phase }); MOVE.placed++; continue; }   // first sight: the service placed them
    // a phase change re-spawns the cadet at the new place: put them back where they were and let them walk
    if (prev.phase !== phase && !w) {
      const t = targetFor(G, n, acad, phase, idx);
      const d = Math.hypot(n.pos.x - prev.x, n.pos.z - prev.z);
      if (d > 2.5 && Math.hypot(t.x - prev.x, t.z - prev.z) > 2.5 && phase !== 'pt') {
        n.pos.x = prev.x; n.pos.z = prev.z;
        const g = { type: 'spot', key: 'rs:walk:' + id + ':' + phase + ':' + day, x: t.x, y: n.pos.y, z: t.z, yaw: 0 };
        try { n.script = g; n.setGoal(g); MOVE.walkers.set(id, { goal: g, phase }); MOVE.transitions++; MOVE.walked++; } catch (e) { }
      }
    } else if (w) {
      if (n.goalKey !== w.goal.key && !n.talking) { /* arrived or redirected */ if (n.state !== 'walk') MOVE.walkers.delete(id); }
    } else if (phase === 'lecture') {
      // between bells inside lectures: walk to the next section's room
      const t = targetFor(G, n, acad, phase, idx);
      if (t.section && Math.hypot(t.x - n.pos.x, t.z - n.pos.z) > 3 && n.state !== 'walk') {
        const key = 'rs:bell:' + id + ':' + t.section.id;
        if (n._rsBell !== key) { n._rsBell = key; const g = { type: 'spot', key, x: t.x, y: n.pos.y, z: t.z, yaw: 0 }; try { n.script = g; n.setGoal(g); MOVE.walked++; } catch (e) { } }
      }
    }
    // measure steps: nothing should jump
    const step = Math.hypot(n.pos.x - prev.x, n.pos.z - prev.z);
    if (prev.phase === phase && step > MOVE.maxStep) MOVE.maxStep = step;
    MOVE.samples++;
    MOVE.last.set(id, { x: n.pos.x, z: n.pos.z, phase });
  }
  for (const id of [...MOVE.last.keys()]) if (!seen.has(id)) { /* off campus (quarters at night or far away): forget */ MOVE.last.delete(id); MOVE.walkers.delete(id); }
  schoolMovementTick(G, phase);
  return movementStats();
}
export function movementStats() { return { phaseTransitions: MOVE.transitions, walksStarted: MOVE.walked, firstPlacements: MOVE.placed, maxStepSamePhase: r2(MOVE.maxStep), samples: MOVE.samples, walkingNow: MOVE.walkers.size, school: MOVE.school ? { pupils: MOVE.school.pupils.length, walks: MOVE.school.walks } : null }; }

// school pupils: children of the town walk to the Common School for the school day and home afterwards
const SCHOOL_SPOT = { x: 1024, z: -166 };
const SCHOOL_START = 500, SCHOOL_END = 920, SCHOOL_RADIUS = 13, ATTENDANCE_DAYS = 30;
export function schoolAttendance(G, who) {
  const name = typeof who === 'string' ? who : who?.name;
  if (!name) return null;
  const record = Object.values(stateOf(G).attendance).find((r) => r?.name === name);
  if (!record || !Array.isArray(record.days)) return null;
  const days = record.days.slice(-ATTENDANCE_DAYS).map((d) => {
    const samples = Math.max(0, +d.samples || 0), present = Math.max(0, +d.present || 0), rate = samples ? r2(present / samples) : null;
    return { day: d.day, sampledMinutes: samples, presentMinutes: present, rate, status: samples < 20 ? 'insufficient-observation' : rate >= 0.5 ? 'observed-present' : 'observed-absent' };
  });
  return { name, observedDays: days.length, days };
}
function recordSchoolAttendance(G, kids, minute, day) {
  if (minute < SCHOOL_START || minute >= SCHOOL_END || (day - 1) % 7 >= 5) return;
  const records = stateOf(G).attendance;
  for (const n of kids) {
    if (!n.pos) continue;
    const name = String(n.name || n.p?.name || '').trim();
    if (!name) continue;
    const id = String(n.p?.id ?? n.id ?? slug(name));
    let record = records[id];
    if (!record || typeof record !== 'object' || Array.isArray(record)) record = records[id] = { name, days: [] };
    if (record.name !== name) record.name = name;
    if (!Array.isArray(record.days)) record.days = [];
    else record.days = record.days.filter((d) => d && typeof d === 'object' && !Array.isArray(d) && Number.isFinite(d.day));
    let entry = record.days.find((d) => d.day === day);
    if (!entry) { entry = { day, samples: 0, present: 0 }; record.days.push(entry); }
    const sample = day + ':' + Math.floor(minute);
    if (entry.lastSample === sample) continue;
    entry.samples = Math.max(0, +entry.samples || 0) + 1;
    if (Math.hypot(n.pos.x - SCHOOL_SPOT.x, n.pos.z - SCHOOL_SPOT.z) <= SCHOOL_RADIUS) entry.present = Math.max(0, +entry.present || 0) + 1;
    entry.lastSample = sample;
    if (record.days.length > ATTENDANCE_DAYS) record.days.splice(0, record.days.length - ATTENDANCE_DAYS);
  }
}
function schoolMovementTick(G, phase) {
  const cast = G.cast; if (!cast?.list) return;
  const kids = cast.list.filter((n) => n.state !== 'gone' && (n.child || n.isChild || (n.look && n.look[18] !== undefined && n.look[18] < 0.2 && !n.acadService)) && !n.held);
  if (!kids.length) return;
  const m = ((G.clock?.minute ?? 0) % 1440 + 1440) % 1440, wd = (S(G).day - 1) % 7, schoolDay = wd < 5;
  MOVE.school ||= { pupils: [], walks: 0, state: new Map() };
  const SC = MOVE.school; SC.pupils = kids;
  SC.state ||= new Map();
  recordSchoolAttendance(G, kids, m, S(G).day);
  const route = (n, at, want, k) => {
    const school = want === 'school';
    const x = school ? SCHOOL_SPOT.x + ((k % 6) - 3) * 1.2 : at.hx;
    const z = school ? SCHOOL_SPOT.z + 4 + Math.floor(k / 6) * 1.2 : at.hz;
    if (Math.hypot(n.pos.x - x, n.pos.z - z) <= 1.5) return false;
    const g = { type: 'spot', key: 'rs:' + want + ':' + S(G).day, x, y: n.pos.y, z, yaw: 0 };
    n.setGoal(g); n.script = g; SC.walks++; n.doing = school ? 'walking to school' : 'walking home from school';
    return true;
  };
  for (const n of kids) {
    if (n.talking || n.script && !String(n.script.key || '').startsWith('rs:')) continue;
    const at = SC.state.get(n);
    const want = schoolDay && m >= SCHOOL_START && m < SCHOOL_END ? 'school' : 'home';
    if (!at) {
      const initial = { want, hx: n.pos.x, hz: n.pos.z };
      SC.state.set(n, initial);
      if (want === 'school') route(n, initial, want, SC.pupils.indexOf(n));
      continue;
    }
    if (at.want !== want) {
      at.want = want;
      route(n, at, want, SC.pupils.indexOf(n));
    }
  }
}
