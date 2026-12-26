# CLAUDE.md — Word Warriors

## The project

**Word Warriors** is a learn-to-read game for Julia, age 4. She knows letter names but
not letter sounds, plays with an Xbox 360 pad and can hunt-and-peck on a keyboard.
Reading fetches things from the rooms of a small house; the reward is a flashy mock
battle between characters she likes, powered up by what she fetched.

An **episode**: bedroom wake-up → entry hall warm-up → the hub and two side rooms →
battle part 1 (the villain's ultimate wins: retreat) → the attic's counter sentence →
battle part 2 (victory) → recap and victory scene → THE END. Steps: `src/episode/state.ts`;
everything else (cast draw, choice mode, rooms, dev keys, `?scene=` URLs): `docs/episode.md`.
The tests play the fixed default episode (`EPISODE_DEFAULTS`, `?cast=default`: Julia,
helper Ellie, villain Evil Tiamat). **Parked** games keep their code but are out of the
episode, reachable by `?scene=`: Sound → Letter, Blend Path, Word → Picture, Spell the
Spell, the alarm and the camp retreat.

**Stack:** TypeScript + Phaser ^3.90 (not 4) + Vite, npm. Playwright for browser tests,
`node:test` via tsx for pure rules. Julia plays on conductor's `game` target, **:5240**;
`npm run dev` uses 5174 (`src/port.ts`); test ports: README, *Ports and servers*.
`C:\Code\seraphinas\seraphinas-secret` is a read-only reference.

**Docs:** the README's table lists them; `docs/systems.md` has each system's entry point,
`docs/rulings.md` Matt's standing calls (what stands where on screen: `rulings-screens.md`), `docs/qa-findings.md` known issues and the open hunt.

## Where things live

| Path | What |
| --- | --- |
| `src/` | `main.ts` boots Phaser; `config.ts` every size and tuning knob; `hookState.ts` / `testHooks.ts` the tests' `window.__ww`; `sceneGen.ts` stops a scene's chains when it ends |
| `src/scenes/` | One scene per episode step, the live side rooms, Wait, DebugRoom, Parent, Pick; parked ones in `parked/`. "Minigame" means only a pool entry (`src/rules/minigames.ts`) |
| `src/battle/` | `BattleScene` (the director), `sim`, `abilities`, `moveChoice`; `stages/` fight styles; `story/` the story fight |
| `src/episode/` | `Episode.ts` the flow (scenes call `advance()`; nothing else decides flow); the rest is Phaser-free |
| `src/menu/` | The escape menu: `Menu.ts` pages and gear, `pause.ts` the game held still, `gameMenu.ts` the buttons (`docs/episode.md`, *The menu*) |
| `src/input/` | `Controls` (pad, keys, virtual pad), `TextEntry` (A–Z), dad lock, Dad's buttons, debug key |
| `src/audio/`, `src/voice/`, `src/listen/` | Synthesised sfx and music; `VoiceBus` (the one voice arbiter), `VoiceBank` (loads clips); `listen.html`'s code |
| `src/art/` | `ArtBank`, `needs` (`artFor`), `gate` (`startScene`: every scene starts through it), `pictureBox` |
| `src/state/` | `ProgressStore` (localStorage, versioned); `progress.ts` the one instance; its save file (`docs/storage.md`) |
| `src/rules/` | Phaser-free, unit-tested rules and draws: `rooms` (`episodePlans`), `recent` (rotations across episodes), `random` (seeded) |
| `src/world/` | `RoomScene` (walk-to-answer rooms), `SideRoom.ts` (every side room's base), `Player`, `houseMood`, the bedroom's `toys` and `showpieces/` |
| `src/ui/`, `src/fx/`, `src/qa/` | Captions, bubbles, the sentence `banner`; particles; the bug-hunt checker's probe (`?qa=1`) |
| `content/battle/` | `roster/` **every character** (each has an evil side, but Santa; the dads' forms have `person`); `fights.ts`, `outfits.ts`, `stories/` (`docs/content.md`) |
| `content/house/` | Bedrooms, rooms and quest places, quests, hub scenes, victory scenes (`docs/content-reference.md`, `docs/bedrooms.md`) |
| `content/phonics/` | `bank.ts` **the word bank**; letter sounds, sentence frames, families, runes, battle effects, spelling (`docs/content-words.md`) |
| `content/voice/` | `script.ts` narrator templates; `ids.ts` (build every line id with its builders, never by hand like `find_move_${w}`); `lines.json` (generated); `clips/` Matt's recordings |
| `content/art/` | `assets.ts` art ids and sizes; `prompts.ts` real-art prompts |
| `public/art/` | Generated, committed. Do not hand-edit |
| `public/voice-gen/`, `art-originals/` | Untracked junctions to the Drive folder. Do not hand-edit |
| `C:\Code\wordwarriors-scratch` | **The scratch home**, outside the repo (`tools/scratch.ts`): logs, briefs, throwaway output, shot runs. Never make a `scratch/` folder in a checkout; a `scratch/…` tool argument means this folder |
| `tools/` | `voice/`, `art/`, `phonics/`, `recorder/` (the recorder page; its hosted copy is never edited there) |
| `tests/` | Playwright specs, `harness.ts`; `unit/` node:test; `shots/`, `perf/`, `qa/`, `variety/`, `progress/` (`docs/tools.md`); the suite's plumbing at the root (`docs/testing.md`) |

## Commands

No `node_modules/`: `npm ci` first (README, *Run it*); a conductor worktree already has it.

**Tests** (each lane's contents, times and `npm run golden`: README, *Tests*):
`npm run typecheck` (~2 s; the test runs do not typecheck); **`npm test` after every
change** (the fast lane, ~15 s: unit and `@smoke`); **`npm run test:browser` before a commit**
(~1.5 min), plus the specs covering what changed (`npx playwright test <spec>`). `test:slow` /
`test:all` (the one full run, ~8 min) **not by default**: only for a change touching every scene.

**Faster tests over thorough tests where reasonable** (Matt): fewer seeds, a faster clock, one
walk shared by several checks. A new browser test over ~10 s gets `SLOW`. Shortcuts,
`WW_WORKERS`: `docs/testing.md`, *Speed, GPU and workers*.

| Command | What |
| --- | --- |
| `npm run dev` / `build` / `preview` / `play` | Serve (5174) / typecheck and build `dist/` / serve it / play the suite's build |
| `npm run voice:lines` / `voice:build` / `voice:status` | Compose `lines.json`; synthesise changed lines (needs `uv` and network); what is recorded |
| `npm run voice:clip -- <id> <file>` / `voice:import -- <zip>` / `recorder:missing` | Install a recording / a phonics-recorder zip / refresh the recorder's `?missing` list |
| `npm run art:placeholders` / `art:gen -- <ids…>` | Paint missing art and rewrite `docs/art.md` / real art |
| `npm run art:alts -- <ids…>` / `art:pick -- <id> <n>` / `art:freeform` | Draw candidates / promote one / images outside the game |
| `npm run art:bedroom -- <room> <look>` / `-- --cards` | Promote a magic bedroom's look / make its picker (`docs/bedrooms.md`) |
| `npm run bank:audit` | The word bank's coverage table, and `docs/words.txt`, **every live word on one page**: run after any bank change (README, *The word bank's coverage rule*) |
| `npm run variety`, `perf`, `shots`, `qa` | Simulated episodes' variety, boot timings, screenshots, the bug-hunt checker (`docs/tools.md`) |

**Content work:** edit `content/`, then "the three commands": `npm run voice:lines && npm run
voice:build && npm run art:placeholders`. Any content or tuning request from Matt ("make it
harder", "for X I pick n"): `docs/content.md`, *Matt says X → run Y*; "add a character": its
*A new roster character also needs*.

**Voice and art tools, art rounds** (a readonly item ending in `pick:`, promoted by a later
one): `docs/voice-art-pipeline.md`.

## Standing contract

- **Reports** go to the path and header conductor's preamble gives, never into this repo.
  ~60-line soft target. Findings, decisions and surprises only; mention tests only for a
  red you could not fix. End with `Report written to <path>`.
- **Commit to the branch you are on.** Commit incrementally as pieces work.
- **Times** in reports and docs are local 12-hour clock times (e.g. 1:40am).
- **Steps over ~30 s run backgrounded**, with a completion waiter on the real process
  (the `npx tsx …` / `playwright` process), never on a launcher wrapper.
- **LF line endings** (`.gitattributes` `* text=auto eol=lf`).
- **Operational facts learned while working go into the README** (*Operational facts*)
  or the docs file of their subject, never only into a report.
- **Specs are named by subject, not by bug hunt** (Matt): touch a test in a hunt-named
  spec and it moves to its subject's (`docs/testing.md`, *What the specs play*).

## House rules

- **Never commit 20 MB or more of tree bytes without Matt's explicit prior confirmation.**
  Art counts; generated voice is untracked and does not.
- **Matt never edits config or content by hand**; prompts apply the values he dictates.
- **Every file has one home** (`docs/storage.md`): git, the Drive folder behind the
  junctions, or nowhere for anything rebuilt cheaply.

## Standing design rules (law)

- **Less waiting, more doing**; the game stops for her only at a real choice: `docs/rulings.md`.
- **No automatic difficulty.** Every help ramp records her level but starts at its most
  helpful and goes no further than `DIFFICULTY`, which only Matt raises (now 2): a word she
  struggles with keeps its help, and a miss brings help back. The ramps: warm-up, bridge,
  Shape-Shifter, rhyme room, a solid frame's skipped listening pass, sound-alike distractors;
  Charge has none. Each game picks words by length in sound units, never by level (but the
  bridge, which leans to blends and digraphs, `BRIDGE.longer`): decoding games short,
  recognition roles any.
- **Every rotation** (cast, forms, rooms, games, variants, scenes, words) remembers across
  episodes through the store's `recent` (`src/rules/recent.ts`).
- **No fail states.** A wrong answer gets a gentle, funny retry (fizzle-and-giggle SFX, a
  wiggle, a joke line) and no penalty; misses are recorded, never punished. Battles
  cannot be lost: Part 1 always ends with the villain's ultimate flooring the heroes,
  framed as "too strong, retreat and get ready", never as losing. Part 2 always ends in
  victory.
- **Speech rule:** voice everything except the word she must read; that word is spoken
  only after she answers, as confirmation. Letter SOUNDS, never letter names (not even as a
  bridge to the sound; X-RAY's "ecks" aside), and never captioned (the placeholder spelling is
  not text to read). A hint sounds out letters one by one (a digraph, SH CH TH CK, as one
  sound) and never blends them. Exceptions:
  - Spell the Spell says its word first (it is writing, not reading; the ghost boxes show
    every letter);
  - in the battle's move choice the partner says which word to pick or which thing to throw
    (she hears it and finds it written);
  - the Shape-Shifter's fix-it says its picture's word, never printing it: she hears which sound
    changed and finds its letter (read-it's word waits for her pick);
  - the rhyme room's miss says the rhyme whole ("Bug, tug... thumb? Listen: bug, tug, rug!");
  - little words (THEY) are heard, then found (`docs/rulings.md`).
- **Move choice holds until she is right.** A wrong pad fires nothing: the fight stays
  frozen, the pad wiggles with the fizzle-and-giggle SFX, and the partner says what she
  picked and what to find ("That wasn't ZAP, that was HUG! Find ZAP!": `not_move_<right>`,
  `was_move_<picked>`, `find_move_<right>`), as often as it takes. Saying the wrong pad's
  word is fine: she has already picked it. The right pad fires the supercharged move.
- **Sentence game** (its passes, step by step: `docs/episode-rooms.md`): the sentence's last
  word is the **key word**, never spoken until she has answered (unless a little word is the
  missing one).
  - Two sentences a side-room visit; the attic's one is mended, then read.
  - Pass 1 (listen) stops at the key word; skipped for the second sentence, and once the frame
    is solid, from `DIFFICULTY` 2. Pass 2 is her turn, and starts by itself, no green: the sentence
    is read up to the key word, which lights in silence and is sounded out unit by unit, never
    blended, never said whole; her green takes the picture she stands at. Right: the whole
    sentence is read with the key word.
  - Voice is a prefix line ("Rilla is scared of...") plus the key word's own `word_<x>`
    line, so no line can leak the key word. A name in a sentence is the bare character
    name, the villain's too (but EVIL JULIA's).
  - Key words, the attic's counter word included, come from her word bag: without
    replacement across episodes, leaning to new and shaky words, never one the episode
    asks for elsewhere; heard or shown elsewhere is no matter (`docs/rulings.md`).
- **All text in the game is UPPER CASE**, upper-cased at display time; line texts in
  `lines.json` keep their case (changing them re-synthesises audio). The grown-ups page
  may stay mixed case.
- **Reading targets never print their answer:** word pictures carry no text (the entry hall's
  included); names as sight words use the name-free `face_<id>` cards. The hall's word is an
  answer, so no room asks for it again that episode.
- **Every instruction speaks with the spoken word highlighted** (the caption ribbon; in the
  sentence game the banner highlights and the caption stays out of the way).
- **Narrator** = the episode's ally, or with no ally the dad who woke her, in his own
  voice whatever his form. Picks before an ally exists are Dada Matt.
- **Interjections** ("Ha!") are SFX, never `lines.json` lines.
- **Letter sounds** are Matt's recordings (`content/voice/clips/`), each its own line id; one
  not recorded yet plays an edge-tts placeholder (why: `docs/engineering.md`).
- **Spelling words are CVC**, so the letter-by-letter hint is right; spelling slips are
  recorded apart from reading (`spelling` in ProgressStore).
- **Selection is walking, everywhere.** Her character is the cursor; every choice (room
  objects, doors, the battle's move words on their pads) is a place she walks to and
  presses green on, never a coloured button. The only button prompt is a green dot over
  the thing in reach. Yellow always = say it again / hint; green is ignored while an
  instruction plays.
- **The house is data:** rooms in `content/house/house.ts`; the villain's mood over the
  house (tint, decals, ambient fx, the wake-up threat) is `house` on the villain in the
  roster.
- **A door she cannot use yet is not there at all.**
- **No family member is ever drawn as a villain** (`NEVER_VILLAINS`) but Evil Julia, Julia's mirror twin.
- **Sprites move only by bob and squash/scale**; in the bedrooms things (not people) may also turn.
- **Keyboard:** A–Z belongs to spelling. Arrows move, Space/Enter green, Q red, Tab
  yellow, 3 blue (never Shift: five presses open Sticky Keys). Esc, or the gear, is Matt's menu: mouse only. **1 / 2 are Dad's no / yes**,
  live even under **dad lock** (backquote / tilde: she walks, no press does anything), only in
  the bedroom and at THE END. **0** toggles **minigame debug mode**; nothing played there
  counts. Dev keys are F-keys only. Free play and the rest: `docs/episode.md`, *Grown-up controls*.
- Elsa, Anna and Jasmine are named in data and lines but described and drawn as
  original archetypes, not lookalikes.
