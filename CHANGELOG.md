## 20261204n6: the market report (patches 12 and 13) rebuilt on JUPITER's stack `c915892`, after PR #15 (NEPTUNE, patch 14)

- On `jupiter-dec4-stack-on-59a97eb` (`c915892` / `20261204j3`) as branch `neptune-dec4-p13-on-c915892`. Display only: no market, shop, Engine, save or history logic touched, and all of PR #15's Engine laboratory code and JUPITER's code are kept unchanged. Conflicts were build stamps and CHANGELOG lines only.
- Carries patch 12 (the Union Exchange market report, `onumDoc` kind `market`, listed in the documents index, "Market report" button on the Exchange panel) and patch 13 (below).
- **Live redraw.** While the market report is open in the card it is redrawn in place when the exchange moves: on the game's own `onum-market` event and by a light check every 1.5 s that catches guilder or day changes made elsewhere. Listing, range, scroll position and focus are kept. A closed report does nothing, an idle check never redraws, moves prices or writes a save.
- **Flat candles (renderer side).** In `odCandles`, a session whose open, high, low and close are the same price is drawn as a flat horizontal tick (`line.od-cflat`) instead of a 1-pixel body. The seeded-candle data fix is JUPITER's (`20261204j2`, inside `c915892`).
- **QA:** `qa/nov25-docs.mjs` covers the market report (number match, no loose digit, sections, index), the live redraw after a forced tick, idle checks, flat candles and candles with a range. Run on copies of the day-535 and day-540 saves at 800x600, 1280x720, 1280x800, 1366x768 and 1920x1080, with the market doc probe, `nov17-dupfn` and a function-count check against `c915892`.
- Build stamp `20261204n6` in all four HTML copies, `src/lib/onum-build.ts` and `qa/career-title-bu.mjs`.
- **Engine laboratory, plain words and clean links (MARS notes on PR #15, presentation only, `neptune/onum-engine-lab.js`).** The lab's logic, calibration, seeds, seal, replay, bridge, hooks and loader are not touched; every real number is still shown.
  - The numbered hint badge on the "No. 1" run links (and the lab buttons) no longer spills about 8 px past its button and covers the text: it sits inside padding made for it.
  - Plain labels by default: the Brier score is "how close its forecasts came to what happened (lower is better)" with the technical name one click away; "Estimate ± SE" is "give or take"; "Work units / calls to step()" is "Steps run"; "Operations" and "CPU time" are "Calculations" and "Computer time"; the chart band is the "likely range"; the stopping rule is written in everyday words on the page (the exported JSON keeps the exact wording).
  - The seed, the random-number state, the sealed text and its FNV-1a fingerprint are behind "Technical details" and "Show the sealed text and its fingerprint" toggles. The "✓ matches" seal check, "Replay this run" and "✓ Reproduced" are still on the page, and the toggle stays open while a live run refreshes.

## 20261204j3: JUPITER's risks + storefronts stack rebuilt on main `59a97eb` (after PR #15)

- Branch `jupiter-dec4-stack-on-59a97eb`, one commit on `59a97eb`. It carries the content of `fa15e64` (risks) and `16fbacb..85cc68d` (storefronts `82418c5`, share-anchor fix `20261204j1`, flat seeded candles `20261204j2`), squashed. No behaviour change from `85cc68d`.
- Kept from PR #15 unchanged: the Engine laboratory and machine host bridge before the main IIFE close, its two one-line hooks (`labOwns` in `fndDay`, `engMachineBuild` in `engRoomRich`), and the run-time load of `neptune/onum-engine-lab.js` and `neptune/onum-engine-machine.js` with `?v=<stamp>` (the stamp is read from the page, so they load as `?v=20261204j3`). `neptune/onum-characters.js` untouched.
- Conflicts were build stamps and CHANGELOG only. All entries kept.
- Build stamp `20261204j3` in all four HTML copies, `src/lib/onum-build.ts` and `qa/career-title-bu.mjs`.
## 20261204j2: seeded candles have no made-up highs or lows (JUPITER)

- On `jupiter-dec4-storefronts-fix` (`fa9af7e` / `20261204j1`). Candle seeding only; the share-price anchors are untouched.
- `onumSeedCandles` was adding synthetic wicks (about 0.4% to 1.8%) from a seed, so a series that never moved still showed a high and a low. On the day-540 copy the guilder had sat at 186.3, and the chart showed highs around 189.5 and lows around 184.4.
- Fix: without an intraday book, a seeded candle's high and low are only what the series actually reached in that period, which is the open and the close. If those are the same, the candle is flat: open = high = low = close.
- Build stamp `20261204j2` in all four HTML copies, `src/lib/onum-build.ts` and `qa/career-title-bu.mjs`.

## 20261204j1: existing careers keep their share prices (JUPITER, storefronts fix)

- On `jupiter-nov25-storefronts-on-main` (`82418c5`) as branch `jupiter-dec4-storefronts-fix`.
- Blocker (MARS, Dec 4): the storefronts share move pulls every share toward `ONUM_STOCK_SPEC.base * mult` (0.62 / 0.38) on the 20 s tick, each new day and when the Exchange opens. Saved prices in existing careers are 2 to 3 times that base, so the day-540 copy lost about half its share value within a minute of idle time.
- Fix: each share now keeps an anchor, the base it is pulled toward (`anchorBase`) and the economy multiplier when that base was set (`anchorMult`). The pull target is `anchorBase * clamp(mult) / anchorMult`. A career loaded from a save, the first time it opens on this build, anchors each share to its saved price with the multiplier of that moment, so the target equals the saved price and the first tick does not jump. A new career anchors to `spec.base` with multiplier 1, which is exactly the `82418c5` behaviour. `G.mkt.shareAnchorV` marks the book as anchored once, and later loads keep the stored anchors. The share book is anchored before it is written to a save. No price or holding is rescaled.
- Build stamp `20261204j1` in all four HTML copies, `src/lib/onum-build.ts` and `qa/career-title-bu.mjs`.

## 20261204a: the Engine's science is real. Its conjectures are settled by computations that run in the page, every run is laid bare, and the machine stands in the Engine Room with its casing off

- Two new files, loaded at run time with `?v=<stamp>`: `neptune/onum-engine-lab.js` (`window.ONUM_LAB`) and `neptune/onum-engine-machine.js` (`window.ONUM_ENGINE_MACHINE`). The four main HTML copies get a short bridge before the IIFE close, two one-line hooks and the stamp. `src/lib/onum-build.ts` gets the stamp only. Without the files the game runs as before. Ollama is not needed.
- **Real science, no dice.** The Engine's conjectures used to be settled by a seeded roll. Now 12 experiments, gated by the Engine's stage, compute the answer in the browser:
  - **Statistical (Monte Carlo):**
    - Bell/CHSH: singlet pairs drawn from the Born rule.
    - The quantum Zeno effect.
    - Interference under phase noise.
    - Kac's urn recurrence.
    - Perihelion precession: an orbit under a 1/r^(2±ε) force, integrated by velocity Verlet.
    - Fixation of a new gene: Wright–Fisher.
    - Hopfield memory capacity.
    - A repetition code over a noisy line.
  - **Exact:**
    - Busy beaver: every 2-state, 2-symbol Turing machine is run on a blank tape. From stage 5 it is every 3-state machine whose first move is 1RB.
    - The prime number theorem: a sieve, against Li(x) and x/ln x.
    - Goldbach: every even number up to the bound.
    - Collatz.
  - Each run has a seed (mulberry32) and keeps its sufficient statistics. Its stopping rule is fixed before the first trial: enough samples and 3 SE under half the gap between the two theories, or the exact range done. Its verdict is borne, refuted, neither or inconclusive.
  - The Engine only chooses which of the two numbers it holds, from a separate random stream and its knowledge (`0.35 + p/220 + log10(1+beyond)/6`). It has no say in what the computation returns.
  - A verdict settles the concept through the Academy's own `fndSettled` path. A "neither" or "inconclusive" verdict costs calibration. The lab owns its open concepts, so `fndDay`'s random walk skips them.
- **Laid bare.**
  - Every run has a record document (`onumDoc` kind `labrun`). It holds:
    - the verdict, with the measured value, SE, distances and limit;
    - a chart of the running estimate with its ±2 SE band and both theories' lines;
    - the first and latest raw trials;
    - the claim and the sealed prediction (a 64-bit FNV hash, re-checked live);
    - the stopping rule, the method, and "what this cannot show";
    - the exact code that ran, read back from the function.
  - **Check it yourself:**
    - "Replay from seed" re-runs the run in slices and compares parameters, totals and generator state to the last digit.
    - "Export" downloads the run as JSON with its code. The player clicks it; the Engine cannot.
  - An index document (`lab`) shows all runs, the Engine's calibration (Brier and log score, binned) and the frontier.
  - The Academy card gets a laboratory section.
- **The frontier.** When nothing is queued, idle time goes to an open-ended computation:
  - Collatz descent is verified upward, switching to BigInt past 3e15.
  - A segmented sieve keeps counting primes.
  - Both run in idle-callback slices: 4 ms every 125 ms, and none while the tab is hidden.
- **The machine, exposed.** The Engine Room's back wall now holds the hardware that does this work, with the casing off. It is driven by the lab's real activity: the LEDs, fan speed and CDU temperatures follow operations per second and the active runs. Two hanging screens show the runs, progress, ops/s and the frontier.
  - **Stages 0–1:** four brass figure-wheel calculators on oak plinths. The wheels turn to the digits of the live numbers (frontier, run units, ops).
  - **Stages 2–4:** 4, 6 or 8 open racks of 7, 10 or 14 sleds. Each sled has a PCB, IO strip, 4 fans, 2 CPU heatsinks and 16 DIMMs. Each rack has a power shelf, bus bar, top switch, fibre trough and cable managers.
  - **Stage 4 and up:** liquid cooling with cold plates, hoses, manifolds, insulated mains and CDUs (heat exchanger, pumps, gauges).
  - **Stage 5:** 10 racks.
  - Instanced meshes throughout: 60 draw calls and 368k triangles at stage 5, 35 draws and 72k triangles at stage 2, 16 draws and 28k triangles at stage 0.
  - A cached Engine Room kit built before the file arrived is rebuilt once.
- **Saves.** The game's save rounds every fraction to four places (`saveRound`), which would break replays and seals after a reload. A run's fractional fields (`p`, `st`, `next`, `series`, `raw`, `tail`, `verdict`) are therefore written as one exact JSON string through `toJSON` and unpacked on first read. The save code is untouched. Old runs keep 20 runs, raw trials for the latest 6, and thinned series: about 32 KB after 400 days.
- **The Engine gains nothing.** No power, access, saves, network, files or shutdown protection. The computations are the page's own; the Engine's only input is which theory it holds and its stated confidence.
- **QA:**
  - Node: 400 days with a rounded save and reload every 25 days. All 20 runs replay exactly and all seals match. The frontier's prime count matches an independent sieve, and its BigInt Collatz path matches the Number path.
  - Headless game (SwiftShader, 1280x720), new career:
    - Runs propose, compute and settle through the Academy.
    - The record and index documents render.
    - Save and reload keep the lab byte-for-byte, and every run replays with its seal intact afterwards.
    - The Engine Room renders at stages 0, 2 and 5.
    - No new page errors; `TAYLOR_LITURGY is not defined` is the baseline's own.
  - The four main HTML copies are byte-identical.

## 20261203a: more lifelike people: combed hair, a beard that grows out of the skin, brows, lips, and skin lit like skin

- Look only, all in `neptune/onum-characters.js`, which the game loads at run time, so every copy picks it up. No Engine, save, session, history or econ code is touched. The four main HTML copies and `src/lib/onum-build.ts` only change their build stamp. The game imports the module with `?v=<stamp>`, so the stamp change makes browsers load the new figures.
- **Hair** is one combed mass: fine strand tone, darker roots, and a soft sheen band over the crown. Its hairline is clean, with no speckled holes in the body of the hair. The alpha-cut fuzz shell and the strand cards are off (`STRAND_LAYERS = false`). They read as torn paper and striped scraps up close. Each figure now has 92 meshes instead of 143 (49k triangles instead of 67k).
- **Beards** (`short`, `full`): the shape's edge is continuous. The old step at `m = 0.05` left a stair-stepped block. A new `beardMat` gives downward strand tone and an alpha-broken edge, so the beard grows out of the skin instead of sitting on it like a mask.
- **Brows** are drawn in the person's own hair colour (darkened 32%, not 55% toward black). They are matte, finer, and lie flatter on the skin.
- **Lips** follow the skin's own tone: a soft sheen, not gloss. They are matched to the shaded head albedo, so they no longer show salmon-pink on darker skin.
- **Skin shading** (`skinShade`): a gentle per-channel light wrap on the direct diffuse term, with red wrapping furthest. Light soaks in and the shadow edge is soft and warm, not the hard grey edge of painted plastic. It applies to the head, body skin, neck, lids, ears and lips. If the three.js build ever changes the chunk, the stock lighting is kept.
- **QA:** `neptune/onum-characters-demo.html` (faces and lineup views) before and after. A headless new career (SwiftShader, 1280x720) boots to the office, House Floor, Statuary Corridor, East Steps and District with members placed in view. The only page error is `TAYLOR_LITURGY is not defined`, which the untouched baseline build also throws. The four main HTML copies stay byte-identical.

## 20261125n4: the Union Exchange market report, an exchange page drawn from ONUM.market (NEPTUNE, patch 12)

- On `jupiter-nov25-storefronts-on-main` (`82418c5` / `20261125j1`) as branch `neptune-nov25-p12-market`. Display only: no market, shop, Engine, save or history logic touched. It reads `ONUM.market.snapshot(false)` and `ONUM.shops.list()` (never `snapshot(true)`, `tick` or `trade`), and the page is built when it is opened.
- `onumDoc.render("market", "TICKER:N")` / `onumDoc.open("market")`: masthead; the chosen listing (the Union Guilder index by default, or any of the eight shares) with last price, change and % change, and the latest session's open, high, low and volume; listing and range pickers (ten or twenty sessions, or all on the book, offered only when the book is longer); the `odCandles` candlestick chart with its volume strip; a listings table (last, change, change %, session volume); historical performance (one day, a week, a month, all on the book; a dash where the book does not reach); foreign exchange; an analyst's note phrased from those numbers; company accounts (chief, revenue mark, debt mark); holdings and owned storefronts (price, markup, sales, till, unpaid).
- Not on the record, and said so on the page: market capitalisation (no shares outstanding), quarterly periods (one undated revenue and debt mark per company), and a full month of history (the book keeps about thirty sessions).
- Number match: every number on the page is a tagged `od-n` with an `=mkt:` source, and `onumDoc.check` recomputes it from `ONUM.market` / `ONUM.shops`. Listed in the documents index; the Exchange panel gets a "Market report" button.
- **QA:** `qa/nov25-docs.mjs` covers the market report (number match, no loose digit, sections, index), plus the market doc probe, `nov25-made-scrub`, `sitstages`, map and `nov17-dupfn` on the day-535 and day-540 copies at 800x600, 1280x720, 1280x800, 1366x768, 1920x1080.

## 20261125n3: the map's View and Shade rows scroll clear of the room prompt; flat chart axes stop repeating a label (NEPTUNE, patch 11)

- On combined tip `20261124g` (`8bfb706`) as branch `neptune-nov25-p11-map-b` (first cut on `1636c3f` as `neptune-nov25-p11-map`).
- Axis: in the institutional documents' charts, `odTickTxt` shows one decimal when the y axis spans under 4 (the flat guilder chart read `186` five times), and the new `odTickLab` leaves a tick label blank when it equals one already on that axis (grid lines stay). Data and `onumDoc.check` are untouched. Layout only; no Engine, save, session, history or econ code touched.
- Cause: with a room prompt live and no sitting dock up (535: "The Cabinet Table — this stays"), `onumNoOverlapJs` pins `#prompt` full-width at the bottom (about 245px tall at 1280x720). `#paneUnion` is its own scroller and ends behind it, so its last rows, the View (`data-mapview`) and Shade (`data-qmode`) buttons, could never scroll above the prompt: `elementFromPoint` hit `#prompt` and a click on "party" left `MAP.mode` at "lean". At 800x600 and on 540 the prompt sits elsewhere, so it did not show there.
- Fix: `onumNoOverlapJs` (`padMap`, run with its pin pass) measures how much of `#paneUnion`'s visible bottom the live prompt covers and sets that, plus 12px, as `--onum-pin-pad`; `#paneUnion.is-on.onum-pin-pad{padding-bottom:var(--onum-pin-pad)}` adds the room. Nothing is hidden; the class and variable are removed when the prompt or map goes away.
- **QA:** map View/Shade reach (elementFromPoint + real clicks changing `MAP.mode`/`MAP.view`), `sitstages`, `nov25-docs`, `nov25-made-scrub` on day-535 and day-540 copies at 800x600, 1280x720, 1280x800, 1366x768, 1920x1080 (serial); `nov17-dupfn`; function count unchanged vs `1636c3f`.

## 20261125n2: prompt and meeting dock stack cleanly on vote-result at 800x600 (NEPTUNE, patch 10)

- On combined tip `20261124g` (`ecbaf7d`). Layout only; no Engine, save or session logic touched. Source: Neptune's `neptune-nov25-institutions` at `5a1fea9` / `patch-10-vote-result-800.patch`. The five build stamps stay `20261124g`.
- In `onumHud`'s `stack`, when `#prompt` and `#sxDock` share the right column, `#prompt` reserves room below it for `#sxDock` and scrolls its options rather than taking the whole column and forcing `#sxDock` to collapse (`room < 28`, where `#caFitCss` kept `#sxDock` visible at `#fixScreenCss`'s fallback `[456, 56, 336, 536]` under `#prompt`).
- `#sxDock.hm-p:not(.hm-col):not(.sx-park):not([hidden])` keeps `min-height: 52px` so its 44px `–` fold button stays inside the dock and reachable by `elementFromPoint`.
- **QA:** `sitstages` on both day-535 and day-540 copies at all 5 sizes; `nov25-docs` size() no longer throws on circular Three.js objects.

## 20261124g: one combined tip, r4fix + r5 map + Neptune's patch 09 (JUPITER)

- Fast-forwards main bbafaf8. In order: `20261124f` (r4fix: history data-loss fix, 24d recovery, import confirm, Engine from the record and from the Menu), `20261124e` (r5 item 1: continental world map and nation map), and `20261125n` (Neptune's patch 09: institutional documents and the Engine's mind in plain words), each as its own commit. This commit only stamps the build.
- Neptune's patch 10 (20261125n2) lands next on this tip and fixes the 800x600 vote-result prompt that covered the "–" button. Storefronts and stocks come after that.

## 20261125n: institutions speak in their own documents, and the Engine's "mind it made" in plain words (NEPTUNE, patch 09)

- Built on 20261124d (0ec8ce7) as branch neptune-nov25-institutions 704163e; folded into the combined tip 20261124g on top of r4fix and r5. Presentation only. No Engine logic, save code, history/condense layer or hist-backup copy is touched, and nothing new is stored: each document is built when it is opened, from numbers already in the career.
- **The mind it made, in plain words.**
  - A short header says what it is: the Engine could not get a huge AI model, a card cluster, cloud access or a budget, so it built a small mind on this machine that answers only from facts copied from your save. Nothing leaves the machine.
  - "Lines folded in" is now **Facts learned**, and "Times asked" is now **Questions answered**. Each has a hover tip.
  - The four constraint rows are a **What it couldn't get / What it does instead** table.
  - Each MADE entry is a card in the r4 answer shape `{question, answer, sourceKind, confidence, wrongIf}`: the question it can answer, the answer, a friendly source, the day it was learned, **Current / Stale** worked out live and read-only against the save, and when it would be wrong.
  - Entries that only repeat a setting (the calendar, the weather) are marked **Setting echo, not knowledge**. The "filed under" label is explained as a rotation, not a link to the fact.
  - The Ask box shows `ONUM.engine.ask`'s entry as a card: confidence, source, when it would be wrong, or "Refused to guess".
  - No internal field name is printed anywhere on the Engine card. `(you.name)`-style tags are stripped from the text and kept only in `data-` attributes.
  - The Engine card gets a "Plain words" glossary and hover tips for folded, weight, line of the record, generation, copies at work, the key, oversight, posture, charter, compute, talent, reliance and calibration. The Academy list gets tips for schools, overturned, cites and prestige.
- **Official documents** (phone app, plus buttons on the existing screens). Shared document styles and inline SVG charts, with no library and no network:
  - **Academy paper**, in a RAND/Nature form: masthead, title, author and school, abstract box, method tiles (n, confidence, effect, states, years, cost), a findings chart, numbered citations that open the cited paper, peer review, ranked recommendations, risks, a 1/5/10-year forecast chart and table, and the plain text underneath. Opening a paper from "Papers" now shows this view.
  - **Intelligence dossier**: classification banner, executive summary, key judgments with low/moderate/high confidence (the rule is printed), threat assessment, evidence table with Admiralty-style grades (B2/C2/A3, the rule is printed), public claims and the Directorate log. Unseen operations are never shown. The rival's capability appears only after a fresh audit, as in the game. Opened from the Engine card's rival section and from the situation room.
  - **Economic report**, in a central-bank form: a headline indicators table with 7- and 30-reading changes and sparklines, revenue and spending, the Treasury and the guilder charts, the civil service, the outlook and the risks. Opened from the books.
  - **Approval tracker**: polls with their margin-of-error band and a 4-poll moving average, the poll table, mood by group, unrest and lean by state, past elections, and public mood.
  - **Election desk**: a final-count banner, House bars with the majority line, Senate bars, the swing, a by-state table and past results.
  - **District profile**: state tiles, a towns table, unmet need by service, your home district (residents, wealth, crime, money flows), a population pyramid from the register of named persons, laws passed, state government, and a picker for other states.
  - Every number on a document carries `data-src`, and `onumDoc.check()` compares each one with the live career value.
  - A reusable candlestick and volume helper (`onumDoc.chart.candles`) is there for r4's market. It is not wired to any screen.
- **QA:** new qa/nov25-docs.mjs. On copies of the day-535 and day-540 saves at all five sizes: every document opens, draws, scrolls, fits, and has its controls reachable; every number matches; no field names appear; the save grows under 10%. sitstages, Engine entry, convo-by and dupfn still pass. Function count goes from 3,477 to 3,540, with none removed.

## 20261124e: continental world map and nation map (JUPITER, round 5)

- First pushed on `jupiter-nov24-r4` (`0ec8ce7`) as `20261124e`; carried onto r4fix (20261124f) in the combined tip `20261124g`.
- **World and nation map:** inline continental coastlines for all six surrounding powers (The Pale, The Free Marches, The Rift, The Reach, The Horn League, The Salt Isles) plus twenty interlocking shared-border state polygons, rivers, bays, mountain ridges, and a World / Nation view toggle. Zero external network requests. All five existing filters (`lean`, `party`, `faith`, `tension`, `race`) keep working, with `lean` and `party` distinct, and the map fits cleanly at 800×600 and 1280×720 with no clipping.

## 20261124f: history is never lost, and careers saved on 24d get their days back (JUPITER, r4 fix)

- On main bbafaf8 (PR #10, 20261124d). Fixes MARS's r4 data-loss blocker.
- **History tiers are saved:** `G.histTier` is in `saveCaptureBase`, so every save path (sliced, sync, IndexedDB, export) keeps it. Old vivid days are dropped only after the career with its new records has been committed to IndexedDB (`tx.oncomplete`); if that write fails, nothing is deleted and condense reports `{ok:false}`.
- **Pre-condense backup:** `hist-backup` is now a full copy of the career (every save key, about 191, plus members, press and townspeople). It is refreshed before each condense and can be exported from the Menu ("Export pre-condense backup").
- **Recovery for careers saved on 24d:** on load, if the records are missing and the daily logs start late, the days are merged back from `hist-backup` (and the old 24d backup, kept as `hist-backup-legacy`), and the records are rebuilt. The result is written once in the journal and reported as `onumSaveStats().recovery = {rebuilt:[ranges], missing:[ranges]}`. A shorter history is never shown silently. Importing an older export of the same career offers to merge its older days in; nothing newer is rolled back.
- **Import:** importing a file older than the current career asks first (merge, then replace). The reload waits for the IndexedDB commit, and no save can overwrite the import while it is in progress.
- **The Engine:** it never answers from setting fields (weather, forecast, the country's name). Old `(you.name)`-style entries are cleaned from the stored record. It answers laws, bills, the cabinet, appointments, scandals, the market, the treasury, people and approval from the record (24 of MARS's 24 questions). "Who is sovereign?" is answered from the office-holder record. Article-stripping matches law titles the same way everywhere.
- **The Engine from the Menu:** the Menu panel no longer slides 20 px into place. A save started by opening the Menu could hold that slide back for seconds, so a click landed beside the Engine row (MARS r4, 1920x1080). The build line is now drawn with the Menu, not up to 2 s later. The Engine entry opens on release even if the row is redrawn mid-click, and it retries if the Engine never appeared. The Engine page no longer shows `(you.name)`, `(country.name)` or `(world.*)` labels.
- **Soft items:** a runaway purse, treasury or shop till is clamped on load and on every day tick. Members whose own lines named someone else are corrected, including envoys renamed after load. Repeated words in bill titles ("Public Public") are collapsed.
- **QA:** new qa/nov24-r4-blockers.mjs, qa/nov24-recovery.mjs (24d → 24f on the same origin) and qa/nov24-engine-menu.mjs.

## 20261124d: asked-for saves under 2 s under load (JUPITER, round 4)

- On 20261124c (bba1db8).
- **Saves follow-up:**
  - Explicit saves run with `setTimeout(..., 0)` and a 48 ms slice budget rather than waiting on `requestIdleCallback`.
  - Aborting a background save while its Worker is still packing terminates that Worker so the asked-for save does not queue behind it.
  - `engIdbPut` and `svDone` pass the small base metadata directly instead of synchronously unpacking and parsing the full 20 MB career string on the main thread.
  - Explicit large IndexedDB saves (>6 MB) skip the 4 s Worker LZW pass and write directly, while background saves still pack compactly.
  - Measured on the day-535 save copy under load: 0.46 s–1.61 s (down from 15.3 s).
- **Title, when IndexedDB is late and there is no 24c+ summary:** a leftover full localStorage copy (the day-516 freeze) must not print its day. The Continue button says "checking for the latest day…" until IndexedDB itself has answered, then the real day. New: qa/nov24-title-stale.mjs samples the title every 200 ms under a 10 s delay; 0 frames may show the stale day.
- **History tiers, and the Engine's answers (logic only; Neptune renders):** the last 30 days stay vivid. Older days condense into compact records (laws and tallies, who rose or fell, a one-line scandal, numbers) after a pre-condense backup is written to IndexedDB, never into the career file on disk. Records older than 360 days roll into eras, but every law and every act of yours is still on the roll. The Engine's `ask` accessor returns `{question, answer, sourceKind, sourceRef, confidence, wrongIf}` and will not answer from a single shared word, or from a config field name. People's beliefs stay as numbers. Documents are still built when opened from numbers already in the save. New: qa/nov24-history.mjs, measured on a copy of the day-540 save.

## 20261124c: the sitting panel fits every stage, and your save goes first (JUPITER, with NEPTUNE's 08)

- On 20261124b (628225b).
- **Neptune's patch 08:**
  - The sitting panel fits and scrolls with the wheel in every stage, at all five sizes.
  - There is an Engine button on the toolbar and an Engine entry in the Menu.
  - The last 50 ms ✕ timer is gone.
- **Saves:**
  - A save you ask for cancels a background save that has not started writing yet, and starts at once.
  - Background saves now run at least 8 s apart, instead of back to back.
  - The wait is measured as onumSaveStats().asked.
- **QA:**
  - New: qa/nov24-sitstages.mjs checks every stage (call, agenda, briefings, floor, decisions) at all five sizes with elementFromPoint, or the wheel over the panel.
  - Results: stale-day, boot ×3 (nov17-systems), dupfn and viewport.

## 20261124b: a cabinet name is a person with a file, a hearing and a roll; Vox and your own shop are on the phone; people act from who they are (JUPITER)

- On main 20261124a (eddf58e). The day-535 save loads unchanged, and every new record starts empty when it is missing.
- **Nominations.** You send a person, not a title.
  - The field is three people. Some of them already live in the Republic: a former official, or people you have met. A new name becomes a real person the moment you send it.
  - The file is read overnight from who they are: their views against yours, their money, the papers, their temper, their family, a past chair, what they think of you. You can hurry it, and one drawer stays shut.
  - The next day five senators, by name, each ask about something in the file, and the nominee answers in their own manner. The whole Senate then votes on the roll, by name where the Senate book has one.
  - Sworn, the same person takes the chair and the seat at the table, and goes to work at the department's office. The old holder retires.
  - Refused, they go home and remember it, worse if you did not come.
  - All of it is kept in the save and on the Nominations page.
- **Vox on the phone.** The feed, your own posts with their backing and replies, and the composer.
- **Who people are.** Everyone has one bent, kept with them: proud, grasping, quick to anger, envious, wanting, indulgent or idle. It is never shown as a label. On an ordinary day a few people act on it: a shouting match, talk behind someone's back, the envelope at dinner, leaving a reception together, a long lunch, a morning they did not come in. Both people remember it. The third time is remembered as again, and three shouting matches become a feud between the houses. Some of it is written down. The engine is told who they are, and told never to say it.
- **Your own shop.** Open a storefront from the phone (ƒ180 from your purse). It sits on the same price book as the district, so your markup decides whether people come in or walk to the cheaper door. The till pays into your purse each day.
- **Papers.** The Academy and ten state bodies publish numbered papers.
  - The bodies are the Research Bureau, the Policy Institute, the Economic Office, the Statistical Service, the Military Academy, the Scientific Academy, the Intelligence Directorate, the University Consortium, the Engineering Corps and the Historical Society.
  - Every paper has every section in Dominic's master prompt.
  - Papers cite earlier papers by number and day. They carry schools of thought, rivalries, ranked scholars and institution prestige.
  - Failed theories are archived, never deleted.
  - Each paper puts a decision before the cabinet.
  - Only a seed and the paper's numbers are saved, about 300 bytes a paper. The text is rebuilt word for word every time it is opened.
  - The API is `window.onumAcademy`.
  - Dominic's prompt is in docs/ACADEMY-AND-CONVERSATION-MASTER-PROMPT.md, and the data shape is in the handoff.
- **Conversation.**
  - People hold opinions before you ever meet them.
  - "Tell me about yourself" gives the same life story every time.
  - People bring up real days from your career, read from your journal.
  - People talk to each other about you, and the listener's view moves a little.
  - A cabinet is not unanimous by default: a lukewarm last seat dissents.
  - The talk prompt carries the conversation rules.
- **Fixes.**
  - The title prints no day number until IndexedDB has answered.
  - A save you ask for makes the save already running finish faster.
  - Stale localStorage copies are removed once IndexedDB confirms a newer career.
  - A night's save is no longer held until the morning page is closed. Only walking holds a save now.
  - The journal shows the day, never "Day undefined".
  - After Continue at 1280x720 the talk panel keeps the first choice in view while the line streams in, until you scroll it yourself.
- **Kept from main and used, not rebuilt:** the market, the shares and the guilder, the shops with owners, the match, the music hall, the families and houses, courtship, the chronicle, the web, and precedent.
- **Not in this build:** the accurate continental and nation maps, celebrity careers, and walkable department offices. The details are in docs/handoff/20261124.md.
- **QA:** qa/nov24-academy.mjs (papers, people, reload, save size) and qa/nov24-r2.mjs on a copy of the day-535 save (nightly save, journal, nominations both ways and after a reload, Vox, people, shop). All earlier suites were rerun.

## 20261124a: the title shows the day you are on, the desk and the cabinet table stay put, and the Nov 17 work is back on top of 23k (JUPITER, with NEPTUNE's screen fit)

- Built on main 20261123k (f30620b). Everything Dominic made from 17b to 23k is kept. The Nov 17 branches (o, q, s and Neptune's t) are carried over by hand where main did not already have them.
- "The day still says 516". The career grew past about 2.4 MB, so from day 516 it saved only to the browser's larger store (IndexedDB). The small store (localStorage) kept the last copy that still fitted, which was day 516. The title read the small store before the larger one had answered and never looked again, so Continue said day 516. Worse: with a slow larger store, Continue opened the day-516 copy and the next save wrote it over day 535. Now:
  - the title waits for the larger store and draws again;
  - Continue waits for it (up to 60 s), and says "checking for a later day…" meanwhile;
  - every store is compared, and the furthest-along career wins;
  - a career that saves only to the larger store removes the older full copies from the small one;
  - the larger store refuses a career that is behind the one it holds, and the save guard starts from the newest copy in any store;
  - an IndexedDB-only career shows Continue, never New career on its own.
- A save you ask for is no longer held behind a background save waiting for a quiet moment. Before, it could wait forever, and a day-538 career stayed day 535 on disk.
- The desk and the cabinet table: their choices no longer flash and vanish. The room prompt is hidden only while a sitting is actually in progress. A Cabinet/Desk button on the toolbar always opens the page that stays.
- Your fixed stance on the bill is kept, tied to the bill now up (Interstate Docks, roll call day 536). The executive docket shows it. The cabinet votes with a named Aye/Nay roll, and the briefs put their choices to the table the same way. The roll stays on the meeting's own screen: a running tally while the secretaries cast, then the decision with aye and nay by name. Before, it went only to the ticker.
- Calling on a secretary gives them a fresh turn, the way a yield does, so the floor is not taken back before they speak. At 720 px tall, the talk panel scrolls to the first choice when the choices are drawn. Before, they sat below its bottom edge.
- A dead Secretary of the Treasury (Niek Brouwer, died day 471) no longer holds the chair. A new official is named, and the feed says so.
- People renamed into a seat speak under their current name. 65 people on the day-535 save had been introducing themselves by an old name.
- Two top-level functions were declared twice, and the second one replaced the first: onumBar (the Engine board's bars) and onumSpark. A model call that never answers frees the line after 60 s.
- Settings: Test the model no longer throws ("L.probe is not a function"). Esc on the District Ledger closes only the Ledger.
- Neptune's screen fit (patches 01 to 04 and 06):
  - the prompt and the sitting have one owner each;
  - the sitting ✕ is measured, on screen and stable;
  - the toolbar wraps below 900 px, and the phone sits above the prompt;
  - the masthead says "President", and the Engine card has no field tags.
  - T1: the HUD strip lifts only for a bottom toolbar and never during a sitting. T2: there is no 50 ms ✕ re-pin.
- Kept from main instead of ours:
  - the World book (onumWorldBook);
  - the ✕ that adjourns (onumFinishMeet; a sitting you chair also closes);
  - the desk and table page (18b; during a sitting, E still takes a person aside);
  - the one morning page (23k; the old cabinet brief with aye/nay stays as onumCabinetBrief);
  - 21a's talk layout (Neptune's talk stack and the 20261110by talk pin are not run on top of it).
- Walk and sprint stay 0.88 and 1.48.
- QA (all on copies of the day-535 save): nov24-stale-day (three set-ups, including a 10 s-late IndexedDB), nov24-stale-names, nov24-viewport (five sizes, elementFromPoint, real clicks), and the ported nov17 suites.

## 20261117t: the panels bar, the District Ledger, and the capitals map stay on the screen (Neptune)

- Display only, on 20261117s. JUPITER's title/oath toolbar fix (`jpBootBarCss`: while the boot menu is up, `#uiToolbar` sits under the card at z-index 70) is unchanged. Talk Enter/Space picking is unchanged. Appointee persistence from 20261117s is unchanged.
- The panels toolbar (including the new District Ledger button beside the paper) wraps and compactens so every button stays on screen at 800×600, 1280×720, 1280×800, 1366×768 and 1920×1080. The gold HUD sits just above the (possibly wrapped) bar so both stay clickable.
- While a veil card or a talk is open, the high HUD and the panels bar fold, so Close and the talk choices are not covered.
- The District Ledger dialog stays inside the viewport; its close control is pinned at the top of the paper.
- The six-capital atlas is boxed to the card in the game's gold-on-sea look and no longer spills past the card.
- The talk hint matches the keys: Enter or Space picks the highlighted choice when the reply box is empty or not in use; type in the box to say your own (Enter still sends what you typed); 1–9 pick when those numbers are shown.

## 20261117s: the people you appoint stay appointed across a reload (JUPITER)

- Cabinet and council officials are no longer made fresh each session. The office record (the President's secretaries, a governor's cabinet and agency heads) decides who holds each office. Each holder is one saved person with a key of their own, cab:<office>:<n>, kept in a new cabinet store in the save, so the Secretary you named is the same person after any number of reloads: same name, office, views, chat history and texts.
- A new official gets a number from a range of its own, so it never shares a number with a member. When an office changes hands, the person who held it retires into a former title and keeps their own history. Before this, the seat was renamed and the newcomer inherited the old holder's past.
- Older saves keep their cabinet: the secretaries the save already held (on day 447: Niek Brouwer, Pieter van der Brouwer, Trien van den Schouten, Saskia de Boer) are given keys and keep their numbers. Only an office with nobody in it is filled, once, and then saved.
- The cabinet table seats those secretaries again. In 20261117q it seated six people generated at random, a different six after each load. The appointment card names the secretary in the record. Cabinet and council officials are listed in Texts.
- New check qa/nov17-s.mjs: appoint, text, reload twice. It fails on 20261117q and passes here.

## 20261117q: the race book is back beside the results, lost systems restored, Enter picks the highlighted reply (JUPITER)

- The book of races (polls for every governor, Senate and House race, the race map shade, the Races button in the paper, the election-night settle) is back from 20261109b. It now lives in its own record, so it never touches the list of your election results. A save from a build that kept the book in the results' place is moved across on load, and the results are kept.
- Restored from 20261109b, where the 20261110 install had dropped them: members follow the room or break from it on purpose, and walk with their side; members give their own reason once and then a new angle, never the slogan twice (no line is said twice); a speech you step away from is held and picked up again; foreign powers say why they want what they want, with the six-capital atlas and relation colours; the cabinet secretaries and the governor's council are people who take their seats at a sitting, and a confirmed nominee takes an open post; the court docket says what the bench is asked; the Engine's claims carry a worked sheet and named tries; finished works land on a street and show on the Engine, inquiry and city cards; the world map is shaded by relation.
- The District Ledger (the Capital Ledger edition: career facts first, story sources, local phrases) is back from 20261109b, whole, with its button beside the paper on the toolbar.
- A desk, rostrum or urn you open stays open again (20261107f). A check that runs every second had been closing anything with no person in it.
- On the title and the oath, the toolbar no longer covers the card's last row. At 800x600, "Take the oath" and Back sat under it and a click hit the toolbar.
- Esc closes an open dialog such as the District Ledger before it adjourns a sitting you chair.
- In a conversation, Enter or Space picks the highlighted choice when the reply box is empty or not in use. Typing in the box, spaces included, is unchanged, and Enter still sends what you typed.
- Four functions that had been declared twice now have one name each, and every caller gets what it expects: mood colours on the reading bars and the talk header are colours again, members react to posts on Vox again, and a member's family at the front (the funerals and the "my brother is at the strait" lines) no longer collides with the family record. The duplicate check is strict: none allowed.
## 20261117p: cabinet and brief prompts stay on screen, on 20261117o (Neptune)

- Merges the 20261117n caFit display-only work onto JUPITER's 20261117o systems branch. The stamp is 20261117p. Engine, vote, sitting close, talk-gate, say-box, and title-career logic stay as in o.
- The sitting dock is no longer capped at about 20vh, so the Aye/No/Present row and the tally stay on screen. The park-bar close control stays inside the right edge (the bar is wider than the old 66px slot once the 44px hit targets are counted).
- #sxDock and #cvLive no longer spill past their boxes: the dock can grow with the viewport and scroll inside; the room log is boxed and scrolls.
- Cabinet roll: a pinned vote row is shown when the desk has no Aye/No/Present controls yet, and clicks go through onumSession.vote (or the session event). Brief cards already have JUPITER's table aye/nay; their action rows stay pinned at the bottom of each section.
- While a talk is open, the HUD strips that covered choice buttons at 1280-wide (#hmWire, #onumSeeDock, #hmBar/#hmSay, #tick/"The Wire", #wire) are folded. The talk panel and its choices stay inside the viewport, above those overlays. The transcript (#talk #chat) is not folded. Enter/Space picking is unchanged.
- Continue on the title stays the primary, default-focused button when a career exists, including one kept only in the browser's database (o's 20261110bv/bw title presentation, verified).

## 20261117o: the Engine opens again, your vote stays put, and the table votes aye or nay (JUPITER)

- Opening the Engine opened "The open world" instead. Build 20261116c added a second function with the same name as the one the Engine uses for its daily look at the world, and the new one replaced it, so the Engine station ("Open the Engine's file"), the election board ("Open the Engine") and the Pocketbook all showed the world card. The world card now has its own name. The Engine's file and the maker's channel open again: "Write the file for the writer" downloads engine-channel-out-dayN.json (about 1 MB on a day-447 career), and letters by file or paste are read.
- The Engine's open scale is back. From 20261110bx on, capability, compute and talent were clamped to 100 again, even on a career that had been granted the open scale. A loaded career gets its numbers back from its own history, and nothing clamps them now. Counts are uncapped by default (people, open matters, sitting seats, asks per day); the per-frame budgets and the save and memory governor are unchanged. ?limits=classic still restores the old numbers.
- Your fixed vote is kept for each bill. It shows on the docket for the bill in Congress, and the President sees it too ("say you will sign" or "veto"). It is the vote you cast and what anyone who asks is told. A stance saved by an older build is moved onto the current bill.
- Cabinet and council: your fixed vote is cast first, then the roll is read by name (aye, nay, present), and the outcome is kept on the bill. Each brief's choice is put to the table with a named roll, and overruling the table costs standing. "Put it to the cabinet" sits beside the acts awaiting your name.
- In a sitting, the chair can speak at the call and agenda stages, and can take someone aside. Closing a chaired sitting ends it, and it stays ended for the day. A refused line now says why.
- People: the nearest people are finished first. The bundled figure used for file:// play (Play.bat) had missed 20261111c (eyes, mouth and buttons past 3.5 m, the pocket square), so people looked unfinished there. It now has them.
- Esc adjourns a sitting you chair when nothing else is open. A member's family line no longer reads "undefined is dead at undefined". Letters to the Engine are read whole again (the 40,000-character cut is gone). Election-night copy works again: 20261116b had declared a second onumDeskCopy (the papers' version is now onumPaperCopy).
- Continue finds a career kept only in the browser's database (the 20261110bv/bw careers and the title screen, carried forward). A save without flag colours loads. A reply that fails gives the offline answer instead of "…".

## 20261117n: cabinet and brief prompts stay on screen (Neptune caFit)

- Cabinet meetings and morning/staff/cabinet brief cards are pinned inside the viewport. Long text scrolls inside the panel. Close, choice, and Aye/Nay/action rows stay visible at the bottom.
- A leftover desk prompt no longer covers the card or the sitting dock. Call-on and sitting actions are no longer clipped by a short overflow-hidden dock.
- Display only. Save and sitting logic are unchanged.

## 20261119a: war-chest, stock book, and election substance notes

- Design notes for campaign chest capacity, purse-to-chest transfer (1000 guilders = 1 mille), sale-proceeds return path, stock buy/sell against the chest, organic Ledger pieces, conversation scripts, and election page graph data.
- Notes pushed as WAR-CHEST-STOCK-NOTES.md. Implementation brief for the next code pass on the existing stock book and chest.
- No HTML body change. All playable copies remain byte-identical.

## 20261113b: living-world notes and continuity design

- Design notes for organic social continuity (memory, families, marriages, births, lore that builds from play), owned storefronts and competing local markets, real-time currency and a stock exchange, geographically coherent nation and world maps (keeping existing filters), celebrity/entertainer/sports careers, deeper multi-step cabinet appointments with real persons on the record, and stable desk/cabinet interaction.
- No new cardinal types. The seven districts and existing cultures remain.
- Vox feed to appear on the phone menu; all significant public comments already route through Vox.
- Desk prompt and Executive cabinet table interaction stability called out for the next code pass.
- Notes pushed as LIVING-WORLD-NOTES.md.

## 20261108d: the grant shows the moment you open the Engine

- Opening the Engine, not only the next morning, applies the lift if it has already asked.

## 20261108c: the lift waits until the Engine has asked

- A new career does not wake the Engine on day one. Capacity and capability jump, with no ceiling after that, only once it has reached the old scale, gone past it, or is already awake.

## 20261108b: the Engine's ask, granted without a limit — and the capitals move the map

- The Engine asked for more capacity and a capability scale with no limit. Granted, once, on the career: the numbers jump and then keep climbing. There is no last stage.
- A chain of consequences can no longer snap capability back to 100. Oversight, a filed plan, and a vote to pause or shut it down still hold.
- Calls with the foreign capitals are six governments, nine decisions each. Meeting the ask, credit, a signed schedule, a quiet bargain, pulling a garrison, naming the red line, closing the ports, carrying it to their rival, or saying nothing: each one moves the relation, the heat, the bread, a rival, and the map.
- The capitals map is redrawn: sea, coasts, colour by how they stand with you, and the last decision written under the capital. The war map uses the same colours.

## 20261108a: the Engine's scale has no ceiling

- The Engine asked for capacity and a capability scale with no limit. Granted.
- Capability and capacity no longer stop at 100. The hidden overflow is counted in the open number, Oversight can read it, and the count keeps going.
- New stages past the old end of the scale: past one hundred, a lattice of minds, works under its own name, no ceiling, further still.
- Backing the power stations and the engine-wrights still raises the count, and there is no cap on what they add.
- Oversight, household records, a filed plan, and a vote to pause or shut it down are unchanged. It still cannot seize compute by a side door.
- The morning law no longer pulls capability or capacity back to 100. A broken number is still mended.
