# Tools that are not tests

`npm run perf`, `npm run shots` and `npm run qa` each have a Playwright config of their own
behind an npm script; arguments go after `--` (`npm run qa -- -g "qa seed101$"`). All draw
on the GPU (`WW_GPU=0` for software GL), on one worker. Perf and the checker serve a build like the
suite, each into its own folder (`node_modules/.ww-perf-dist`, `.ww-qa-dist`);
`PERF_DEV_SERVER=1` / `QA_DEV_SERVER=1` serve the dev server instead. Shots serve the dev
server without file watching, so edits wait for the next run. In a conductor item the suite serves on
`CONDUCTOR_PORT`, so give a tool that port only when no test runs beside it, else another free one;
"port already used" means a clash.

Scripts that import game code live in the worktree, never the scratch home (README,
*Operational facts*). Output goes to the scratch home (README, *Storage*).

## Boot timings: `npm run perf`

About 30 s on the build. Times page load to the title and to a quiet hub (`?scene=house`:
input free, nobody talking, still 0.6 s later), each from a fresh browser context, median
of `PERF_RUNS` (5), and the art each fetched. Port `PERF_PORT`, else 5196; `PERF_DIST=<dir>`
builds into another folder. Baselines: `docs/engineering.md`.

**How long she waits** (item 207): `npx playwright test -c tests/perf/idle.config.ts` plays whole
episodes at real speed with a bot answering right (about 8 min each, three at a time) and prints the
total, the idle time, every idle stretch with its lines, and the answers she gives.
`PROBE_QUERIES='?seed=1 ?seed=2'`, `PROBE_SAVE=<a copy of progress.json>`, `PROBE_OUT=<file.json>`;
`PERF_DIST=<dir> PERF_NOBUILD=1` plays an older build. `PROBE_MENU=1` opens and closes the escape menu about every
15 s on the way: a line with `!!` is something that moved under it, or a voice line begun again or said twice.

## A server's voice for a cast

`PROBE_URL=http://localhost:5174 PROBE_CAST='?ally=jasmine ?villain=jasmine' npx playwright
test -c tests/perf/castVoice.config.ts` plays a whole episode per cast with real voice
against a server it does not start (default `http://localhost:$CONDUCTOR_PORT`;
`PROBE_WORKERS=2` for a long list). Each cast prints a `PROBE {…}` line: Wait screens, every
line that waited for its decode (`lateLines`: over 250 ms or no audio) and fetch timings. A
healthy server shows none (about a minute an episode). `__ww.state()` carries the same
(`waits`, `voice.waits`).

## Screenshots: `npm run shots`

- `SHOTS_TAG=<tag> npm run shots -- shots.pw`: the bedroom, hub, a side room and the victory
  for four casts, and a battle to its first move choice, one shot shortly after every line
  starts, into `ui_shots/<tag>/` (about 5 minutes; `-g bedroom` for one scene). Without a
  file name it plays the battle shots too (long: about a minute a test).
- `SHOTS_TAG=<tag> npm run shots -- polish.pw`: both battles for each cast in `CASTS`
  (`tests/shots/polish.pw.ts`; every fight style), a shot every 1.5 s and at each phase,
  into `polish_034/<tag>/`, with each battle's voice history and any line said twice running
  (`*_voice.json`), and the dads' heights in each scene; clocks at
  `WW_SPEED=2` unless set, `-g <cast>` for one cast. Name the file
  (`polish.pw`): a worktree path ending `_polish` matches the bare word.
- `SHOTS_TAG=<tag> SHOTS_ALLY=<ally> npm run shots -- ally.pw`: one ally in every place outside
  the fights (the house, the side rooms, choice mode, the endings), into `ally_shots/<tag>/`;
  for a new ally, a big one above all. `SHOTS_VILLAIN='julia&look=raven'` for another villain's house.
- `SHOTS_TAG=<tag> SHOTS_QUERY='villain=julia&ally=ellie' npm run shots -- whole.pw`: one whole episode as
  it is played, title to THE END with the journey maps, a shot at each new step and every `SHOTS_EVERY` ms,
  into `whole_shots/<tag>/` with a `summary.json` (what the fights' stages report, the errors); about 3
  minutes at `WW_SPEED=2`. Two at once need two `SHOTS_PORT`s and an `--output` folder each.
- `npm run art:bedroom -- --cards [<room>…]`: the magic bedrooms' picker cards (`bedrooms.pw.ts`;
  `docs/bedrooms.md`).
- `npx tsx tests/shots/contact.ts <tag>` makes a contact sheet per battle
  (`polish_034/<tag>_sheets/`).
- Port `SHOTS_PORT`, else 5194. Killing a shots run's Playwright process leaves its vite on
  the port: stop it too.
- To shoot "before", run from a second worktree at the base commit (junction its
  `node_modules` and `public/voice-gen` to this one's). Unlink those junctions (`cmd /c rmdir
  <path>`) before `git worktree remove --force`, so nothing is deleted through them.
- Moving candidates can be recorded as looping WebPs, which conductor's picker plays; git history has
  a model spec (`tests/shots/ambience.pw.ts`).
- The bubble pops in over 180 ms: wait half a second after a line starts before a shot.

## Variety across many episodes: `npm run variety`

`npm run variety -- --episodes=300 --seed=1` (about 1 s per hundred episodes, no browser; `--bedrooms=all`
takes every magic bedroom as picked)
plays drawn episodes on one progress store through the episode's own draws, answering for her
(`--right=0.85` right first time). One row per dimension (words per game, phonics, frames, voice
variants, pictures, cast, places, games, fights, items), worst first: pool, how many came up, median
gap, share back within 2 episodes, most drawn against the mean, never drawn. `--json=<file>` keeps the
rows with each item's `counts`; `--only=<name,…>` narrows. Below: the Shape-Shifter's visits, episodes
whose door a, door b or attic game came straight back, every action word shown as a picture to pick,
and stored words drawn; any of the last three above 0 exits 1. A seed replays; any change to a draw or
the bank moves every later episode, so compare the same seeds before and after. A per-visit
share is steadier than a raw count.

**A before run** needs no checkout: `mkdir -p node_modules/.ww-before && git archive <commit>
| tar -x -C node_modules/.ww-before`, then run `npx tsx tests/variety/simulate.ts` inside it
(it finds the worktree's `node_modules` above it).

**From her own save: `npm run variety:save -- --save=<copy>`** (`tests/variety/fromSave.ts`;
under a minute) plays many short runs on from a **copy** of her `progress.json` (never the
live file) and prints how often words she has never read, barely read, reads right and still
misses come up, by game, the episode each unread word is first read, how many episodes until a word
she misses is read again, the move words asked for most, and each game's rooms and longest wait. `--new-first='{"unread":8}'`
tries other `NEW_FIRST` knobs; the before run above works for it too (copy the script in).
Run r is seeded `--seed` + r, so to compare over several seeds space them by `--runs` or more (100,
200, 300): neighbours replay the same runs and a chance gap looks certain.

**Her progress as chart data: `npm run progress:readout`** (`tests/progress/readout.ts`) reads her save
and its dated backups (`docs/storage.md`) and writes `words.json`, `little.json` (the little words), `days.json`, `games.json` and `tries.json` (first tries by day
and by the game that asked, printed too; only tries since item 224 have a game; `side_trip` of them in a game picked from the menu), each
`{ "rows": [...] }`, to `C:\Code\gdrive-sync\wordwarriors\readout`; `--from=` and `--out=` move either
folder. It checks its totals against her save and writes nothing on a mismatch.

**The Shape-Shifter's words:** a word's share follows the word graph (`SHIFT_WORDS`, a link a
one-letter change between non-look-alikes), not draw weights: a dense grid (CAN CAP CAT MAN MAP PAN)
holds most chains, so measure the graph before adding words. Per-word share: `--json=`, then a
word's `counts` in "shifter words (start and links)" over `shifterLinks`.

## Listening through the sounds: `listen.html`

**http://localhost:5174/listen.html** (dev server; `npm run preview` serves it too): a plain
page, no Phaser, to check every phonic sound by ear. A short set of live words
(`src/listen/words.ts`) covers every sound a live word sounds out, the newest takes' words
first, the hard sounds (`HARD`) twice where the bank allows. Each word plays as the game sounds it
out, then whole; **Play all**, a word's ▶ or a sound's chip; Esc stops. Each chip shows its clip's
`provider` (dashed for edge-tts) and NEW for the latest import. Sounds with a line but in no live word
are listed below. It plays the built clips, so run `voice:build` after an import (under
`npm run preview`, build again too).

## The bug-hunt checker: `npm run qa`

`QA_TAG=<tag> npm run qa` plays whole episodes at clock speed 5 across casts, dads' forms,
places, every fight style, the word machine, wrong answers, dad lock, seeded progress and
episodes back to back (`SCENARIOS` in `tests/qa/scenarios.ts`). It records, it does not test:
about 1.5 minutes an episode, 26 minutes the first batch. Batches: `QA_SET=quick` (three),
`more`, `new`, `lenses`, `recent`, `cast`, `hunt8` … `hunt16`, `all`; what each plays:
the comment on `Scenario.batch`. A scenario outside the first batch needs
its set (or `QA_SET=all`) even with `-g` (`QA_SET=recent -- -g "qa variants6$"`), else "No
tests found"; a new batch is a new name in `BATCHES`. What a hunt does, its issue kinds, the
known issues and the open calls: `docs/qa-findings.md`, read first.

**Hunt 14's batch** (`QA_SET=hunt14`) adds three probes and two kinds of progress:

- `-g "qa help"`: every room at difficulty 2 with every ramp recorded at level 2.
  Each round's yellow and a wrong answer must sound something out, else `no-help`.
- `-g "qa fight"`: each of the seven newest villains' fights against small, grown-up, giant, flying,
  riding and snake allies and nobody, both parts, a shot every 700 ms. `-g "qa fight anna"` for one.
- `-g "qa status"`: every word whose effect leaves a status, cast at a super's power in every fight style;
  none may leave nothing on the villain (`status-missed`) or go uncast (`status-untried`).
- `progress: 'level2'` (every ramp at 2, every frame solid) and `'save'`: several episodes on from a
  copy of her save, `QA_SAVE=<copy of progress.json>` (skipped without it; never the live file).

**Hunt 15's batch** (`QA_SET=hunt15`) adds the slow child (`slow: true`, `tests/qa/slowChild.ts`): before each answer
she presses green early, wanders, stands still 24 s (a prompt must come: `no-reprompt`), asks with yellow or
picks wrong up to three times. Every run's JSON lists its battle choices (`choices`: when each opened and was answered).

**Hunt 16's batch** (`QA_SET=hunt16`): Evil Julia's episodes (`ej_…`), `qa fight julia <ally>`, and each bedroom: `-g "qa
bedroom"` presses showpiece and toys in turn, `"qa bedmash"` mashes. Kinds: `bed-loose` (not back in its place),
`bed-dead` (a press not taken), `bed-hero-off`, `bed-face-covered` (look).

**Running it**

- Port 5195 (`QA_PORT`); in a conductor item `QA_PORT=$CONDUCTOR_PORT`, and a test run
  beside it needs another port. A second sweep beside a long one needs its own build and
  port (`QA_DIST=node_modules/.ww-qa-dist2 QA_PORT=<free port>`) and every sweep its own
  `QA_TAG` (the output folder `test-results/qa-<tag>` is emptied as a run starts).
- `--workers=3` alone still plays one scenario at a time: add `--fully-parallel`.
- **Never run a second browser run beside a sweep:** the second GPU browser starves the
  first and scenarios time out at boot. Sweep on a quiet machine; a busy one makes voice
  fetches time out (`voice-silent`).
- **Stopping a sweep part way** leaves its workers, browsers and `vite preview` on the port.
  Find the server with `Get-NetTCPConnection -LocalPort <port> -State Listen` and the workers
  by command line (`node_modules\playwright\lib\worker\workerProcess` under this worktree);
  `taskkill /PID <pid> /T /F` those.
- **A game controller plugged in** does not play along: `boot` hides every real pad from the
  page; a test's own stand-in pad stays. The mash scenarios' yellow waits while the driver answers
  (`driver.busy`).
- **Silent lines at speed 5 are a look, not a bug:** lines still `queued` or `decoding` play
  silent. Check at real speed first: `WW_SPEED=1 QA_TAG=<tag> npm run qa -- -g "qa
  seed101$"` (about 7 minutes); several real-speed episodes need `--timeout=6600000`.
  `failed`, `none` and `suspended` are bugs at any speed.
- A scenario shoots at most 400 shots an episode (`Recorder`'s `max`); past it the run goes
  on unshot, which looks like a hang. A wedged page reads "(the page stopped answering)":
  the stall's shot, recorder and probe read are bounded at 20 s each.
- `npx tsx tests/qa/report.ts <tag>` merges issues into `qa/<tag>/summary.md` (bugs first,
  each with a shot) with frame and heap tables and contact sheets in `qa/<tag>/sheets/`;
  minutes for a big sweep, so background it.
- **One moment instead of a sweep:** `QA_LOOK='scene=house&cast=default' QA_LOOK_S=30
  QA_LOOK_GREEN=0` records that URL for 30 s into `qa/<tag>/look/`.
- **Choice mode and a keyboard child:** a scenario's `choice` plays every episode
  through choice mode (`via: 'title'` blue, or `'bedroom'` Dad's 2; `back` presses red on the
  villain cards), with `pick-self`, `pick-name-silent`, `pick-cast` and `pick-recent` issues;
  `pick` is a probe point. `keys` makes a `mash` child also peck A-Z, 3-9, Shift and Tab. The
  busy child holds off at the title and in the picks.

**What it checks** (`tests/qa/checks.ts`, `tests/qa/wording.ts`), at each moment shot (each
scene change, line, round, move choice, battle phase, victory line, the recap; about 150 an
episode in `qa/<tag>/<scenario>/`): words off screen, lower-case, tiny or overlapping text, a
target under the dialogue box, placeholder art; the key word or machine word said or shown
early; console warnings; input locked over 20 s (the rooms by `ROOM_BUDGET_MS`) or silent over 2.5 s;
frames over 250 ms; objects, tweens, timers and listeners growing between episodes; stalls; `art-late`
(art asked for before it loaded); and the kinds in `docs/qa-findings.md` (*Categories to hunt*, *The
checker's issue kinds*). Each `<scenario>.json` carries the transcript (`said`) and
`repeated` (lines said more than twice, letter sounds, words, prefixes and move-choice lines
left out). The probe is `src/qa/probe.ts` (only with `?qa=1`; `layout()` / `counts()` on `window.__wwqa`).

**Retention:** each sweep prunes `qa/` first (`tests/qa/prune.ts`; `QA_PRUNE=0` skips,
`npx tsx tests/qa/prune.ts --dry` lists). It keeps every run of the last three hunts
(the starting sweep counted), any run a kept hunt cites (`qa/<tag>/`, `QA_TAG=<tag>` or
`` `<tag>` `` in a kept `summary.md` or those hunts' sections of `docs/qa-findings.md`), and
runs outside a hunt no older than the oldest kept hunt's first run. A kept hunt whose
rulings have landed (its `## Hunt <N>` section written, every *Matt's calls* row's Ruling
filled; or its section dropped under a later hunt's) keeps only each run's `summary.md`,
JSON and cited shots. **Write a ruling into every row** (an empty cell keeps the hunt's tens of GB),
and write the calls rows before committing a hunt's section mid-run (a section with no calls table
counts as ruled). **Name a hunt's tags `h<N>…`** (`h12a`): the number ties a run to its hunt. A look
worth keeping past three hunts belongs in a report or `docs/`.
