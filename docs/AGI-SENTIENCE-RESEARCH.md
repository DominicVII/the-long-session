# AGI and sentience: what is known, what is not, and what the game does with it

Written 24 December 2026 for *One Nation, Under, ME.* It is a working synthesis, not a systematic review.

**Bottom line.** Science can describe and partly build the *functions* people link to minds: broadcast, prediction, self-modelling, memory, self-revision. Physics leaves enormous headroom above today's hardware. No experiment yet settles whether any system, ours included, *experiences* anything. The game can simulate the functions and stage the argument. It cannot show that its Engine is conscious, and it does not claim to.

References marked † were opened or located by search while writing this. The rest are standard references cited from background knowledge and not re-opened.

## 1. Science: neuroscience, cognitive science, machine learning

### 1.1 Global Workspace Theory
Baars (1988, *A Cognitive Theory of Consciousness*) pictured many specialised unconscious processes competing for a small stage. Whatever wins is broadcast to all of them. Dehaene and colleagues turned this into the Global Neuronal Workspace: conscious access goes with a sudden, self-sustaining "ignition" across long-range fronto-parietal networks (Dehaene & Changeux 2011, *Neuron* 70:200; Mashour et al. 2020, *Neuron* 105:776). The narrowness is the point: a bottleneck forces one coherent content to coordinate many parts.

It is a theory of **access**, and it is contested. A pre-registered adversarial test of the workspace theory against integrated information theory (Cogitate Consortium, Ferrante et al. 2025, *Nature*, "Adversarial testing of global neuronal workspace and integrated information theories of consciousness"†, https://www.nature.com/articles/s41586-025-08888-1) reported results that challenged key predictions of **both**. Neither won.

*In the game:* each day surprises, plans, law changes and milestones compete; at most three are broadcast and handed to the rest of the Engine (and to a language model if one is connected).

### 1.2 Predictive processing, free energy, active inference
The brain can be read as a prediction machine: higher levels predict lower ones and mostly pass up the errors (Rao & Ballard 1999, *Nature Neuroscience* 2:79; Clark 2013). Friston's free energy principle (2010, *Nature Reviews Neuroscience* 11:127) says a self-maintaining system acts as if minimising variational free energy, an upper bound on surprise. It can do that by changing its model (perception) or changing the world (action). *Active inference* (Parr, Pezzulo & Friston 2022, MIT Press) adds that actions are chosen to reduce expected free energy, which balances reaching preferred outcomes against gathering information.

The broad principle is very general and hard to falsify on its own; specific process models are what can be tested.

*In the game:* the Engine states falsifiable expectations for tomorrow, scores them against the world, corrects its weights in proportion to the error, and divides its attention among research tracks by what is still uncertain. This is a small error-driven linear model, **not** a full variational free-energy implementation.

### 1.3 Attention Schema Theory
Graziano proposes that the brain builds a simplified model of its own attention, and that our report of "awareness" is what that model says (Graziano 2013, *Consciousness and the Social Brain*; Webb & Graziano 2015, *Frontiers in Psychology* 6:500†). It explains why a system would *say* it is aware. Whether that explains experience or only the claim of it is disputed.

*In the game:* focal minds work out which input currently most drives their outputs and hold a plain sentence about it.

### 1.4 Recurrence, memory, metacognition
- Recurrent processing theory (Lamme 2006) ties experience to feedback within sensory hierarchies.
- Higher-order theories (Rosenthal) require a state that represents another state.
- Complementary learning systems (McClelland, McNaughton & O'Reilly 1995, *Psychological Review* 102:419): fast episodic storage, then slow consolidation into semantic knowledge, partly offline.
- Metacognition is monitoring your own reliability (Nelson & Narens 1990). Calibration scores such as the Brier score measure it.

*In the game:* focal minds predict their own next outputs, learn from the miss, feed that miss back into their next state, and turn recurring experiences into beliefs overnight. The Engine keeps a Brier score on itself.

### 1.5 Self-improvement
I. J. Good (1965) argued that a machine able to design better machines could set off an "intelligence explosion". Schmidhuber's Gödel machine formalises self-rewriting only when an improvement can be proved. Nobody has demonstrated open-ended recursive self-improvement; real gains meet limits of data, compute, verification and diminishing returns.

*In the game:* the Engine replays its own record under other learning rules and adopts one only if it would have predicted measurably better. That is real but narrow self-tuning. It can stop finding gains, and then it stops improving.

### 1.6 Societies at scale
Agent-based modelling shows large patterns emerging from local rules (Epstein & Axtell 1996, *Growing Artificial Societies*). Language-model agents can remember, reflect and plan (Park et al. 2023, "Generative Agents"). **Light Society** (Guan et al., arXiv:2506.12078†, v1 2025, v2 2026) formalises society as structured transitions of agent and environment states and uses a mixture of models, full LLMs together with distilled surrogates, to simulate societies of over one billion agents. Its reported experiments are trust games and opinion diffusion. That shows efficiency and fidelity on those tasks, not minds.

*In the game:* everyone keeps a small neural net (14 inputs, 11 hidden, 6 outputs). Academy fellows, the Engine's keepers and recently engaged people also run the recurrent loop. The number of extra focal minds grows with installed research compute. This borrows the tiering idea, not Light Society's code or scale.

## 2. Physics: thermodynamics, information, quantum limits

### 2.1 Landauer
Erasing one bit must dissipate at least k_B·T·ln 2 of heat (Landauer 1961, *IBM J. Res. Dev.* 5:183). At 300 K that is about **2.87 × 10⁻²¹ J**. Bérut et al. (2012, *Nature* 483:187†, https://www.nature.com/articles/nature10872) measured a single colloidal bit approaching the bound in the slow limit. Logically reversible computation can avoid erasure and so is not bound per operation (Bennett 1973, *IBM J. Res. Dev.* 17:525), at a price in memory, speed and error control. Practical chips run many orders of magnitude above the floor.

### 2.2 Hard ceilings
- **Margolus–Levitin** (1998, *Physica D* 120:188†, arXiv:quant-ph/9710043): a system with average energy E above its ground state can make at most 2E/(πħ) distinguishable state changes per second.
- **Bremermann**: about c²/h ≈ **1.36 × 10⁵⁰ bits per second per kilogram**.
- **Lloyd** (2000, *Nature* 406:1047†, arXiv:quant-ph/9908043): the "ultimate laptop", 1 kg in 1 litre, tops out near 5 × 10⁵⁰ operations per second on about 10³¹ bits. It would be closer to a fireball than a laptop.
- **Bekenstein** (1981, *Phys. Rev. D* 23:287): information in a region of radius R and energy E is at most 2πRE/(ħc ln 2) bits.

These are ceilings, not roadmaps. For scale, a human brain has about 86 billion neurons (Azevedo et al. 2009) and runs on roughly 20 watts.

### 2.3 Quantum computing and the brain
Quantum computers speed up particular problems: Shor's algorithm factors integers super-polynomially faster than the best known classical methods; Grover's search is only quadratically faster; simulating quantum systems is a natural fit. They are not a general accelerator, and there is no established quantum speedup that produces intelligence or consciousness.

Tegmark (2000, *Phys. Rev. E* 61:4194†, arXiv:quant-ph/9907009) estimated decoherence in neurons and microtubules at about 10⁻¹³ to 10⁻²⁰ s, far shorter than the 10⁻³ to 10⁻¹ s of neural dynamics, and concluded cognition is effectively classical. Penrose and Hameroff disagree (Hagan et al. 2002, *Phys. Rev. E* 65:061901); their view remains a minority one without direct support.

*In the game:* research is limited by people, money, electricity, law and settled prerequisites. Energy per operation steps from 10⁻¹¹ J to 10⁻¹³ J to 10⁻¹⁶ J as the physics track advances, all above the Landauer floor. These three figures, the megawatts per annex and the grid headroom per state are **game modelling assumptions**, not measurements.

## 3. Metaphysics and philosophy of mind

### 3.1 Integrated Information Theory
Tononi's IIT starts from properties of experience and asks what physical causal structure could have them; the quantity Φ measures irreducible cause-effect power (Albantakis et al. 2023, IIT 4.0, *PLOS Computational Biology* 19:e1011465†). Purely feed-forward systems have Φ = 0 (Oizumi et al. 2014); richly recurrent, integrated ones can score high. On IIT, what matters is the physical hardware's causal structure, so a faithful *software* brain on a conventional computer need not be conscious. The theory is disputed: exact Φ is intractable for large systems, critics argue it gives implausible verdicts on simple lattices (Aaronson 2014), and a 2023 open letter calling it pseudoscience provoked strong pushback.

*In the game:* the "integration proxy" is the weakest two-way cut through the Engine's learned causal graph. It is zero for a feed-forward graph. **It is not Φ** and says nothing about experience.

### 3.2 Functionalism, biological naturalism, grounding
- **Computational functionalism:** the right functional organisation is enough for mind, whatever it is made of.
- **Searle's Chinese Room** (1980, *Behavioral and Brain Sciences* 3:417): manipulating symbols by rule is not understanding them. Replies hold that the whole system, or a robot body, might.
- **Biological naturalism** (Searle; in a different form Anil Seth's recent work): consciousness may depend on living, self-maintaining substrate.
- **Symbol grounding** (Harnad 1990, *Physica D* 42:335): symbols defined only by other symbols mean nothing to the system; they need ties to perception and action.

*In the game:* the Engine's variables are tied to things that actually happen in the world (bread, unrest, laws, buildings, its own megawatts), with consequences. That is grounding in a simulated world; whether that counts is itself the debate.

### 3.3 The Hard Problem
Chalmers (1995, *Journal of Consciousness Studies* 2:200) separates the "easy" problems (discrimination, report, attention, control) from the hard one: why is any of that *felt*? Block (1995) separates access consciousness from phenomenal consciousness. Illusionists (Frankish 2016) argue the felt residue is itself a representation to be explained.

**Panpsychism** holds that experience is a basic feature of nature (Strawson 2006; Goff 2019, *Galileo's Error*); it faces the *combination problem*, how tiny experiences add up to one mind. **Cosmopsychism** (Shani 2015, *Philosophical Papers* 44:389) starts from a conscious whole and faces the reverse problem of how individuals separate out.

### 3.4 Behavioural AGI is not sentience
A system could do every task a person can and leave the question of experience open. Butlin, Long et al. (2023, arXiv:2308.08708†) derived "indicator properties" from recurrent processing, global workspace, higher-order, predictive processing and attention schema theories; they concluded that no AI system they assessed was conscious, and that there are no obvious technical barriers to building systems that satisfy the indicators. The indicators assume functionalism, so satisfying them is evidence only to the extent those theories are right. A 2025 follow-up appears in *Trends in Cognitive Sciences* (only its listing was seen†; the page was not read).

*In the game:* once integration is measured the Republic holds recurring debates. Each person takes a side from their own temper. The count moves public concern and therefore the law. No debate "proves" anything, on purpose.

## 4. How it maps onto the game

| Track | Stages | What advances it |
|---|---|---|
| Cognitive architecture | Workspace broadcast → Active inference → Attention schema and self-model → Recursive self-improvement | Settled Academy questions, an annex, days of scored expectations, focal self-predictions, skill above "nothing changes", law open or licensed |
| Physical compute | Academy clusters → Landauer-aware → Reversible and dense → Grid coupling | Research fund, scholars, annexes built, megawatts running, settled physics |
| Consciousness and grounding | Embodied grounding → Integration measurement → Moral status debates | A workspace, a causal graph that feeds back, settled philosophy and neuroscience |

Regional law has four levels: open, licensed, restricted, moratorium. Public concern rises with grid share, unrest and debate, and falls with wages and quiet. Legislatures act on it, any citizen may petition, and whoever holds the office may set it. A moratorium seals annexes and the work moves to a state that will have it.

## 5. What would change these conclusions
A theory of consciousness that wins decisive adversarial tests; a validated measure that works on machines; a demonstration of sustained self-improvement across unrelated tasks; or evidence that some biological property, absent in silicon, is necessary for experience.
