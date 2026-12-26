# Systems in detail

The inside of the bigger systems in `docs/systems.md`: names to grep, knobs, hooks.
Where the code disagrees, the code wins.

## Art on demand

`artBank.ensure(ids)` / `prefetch(ids)` fetch each `public/art/<id>.png` once (high
priority for a scene about to show), decode it and add it to the textures. A missing file
or lost fetch gets the magenta square, retried by `retryFailed`, swapped in by `applyHeld`.
`artFor(sceneKey, draw)` lists a scene's art. `startScene` starts at once when the art is
in, else behind the Wait scene (`voiceBank.pauseWhile` meanwhile); each scene's CREATE
prefetches the scenes that can follow. Art read before it loaded warns `art: not ready
<id> (<scene>)` (`art-late` in the checker, an error in `collectErrors`). `__ww.art()`:
missing textures, magenta ids, late asks, loads in flight.

## Episode flow

Steps: title → (choice mode's picks) → bedroom → entry hall → house 1 → battle 1 → house
2 → battle 2 → victory. `Episode.ts` holds the flow and re-exports: `state.ts`
(`episode`, `steps()`, `sceneForStep`, `isStepKind`); `draws.ts` (cast draw:
`setCastOptions`, `castEpisode`, `rememberCast`, `resetEpisode`, `chooseAlly`,
`chooseVillain`); `cast.ts` (`waker`, `helper`, `narrator`, `castArt` / `castFace`,
`villainSpec`…); `plans.ts` (`giftWord`, `movePlan`, `housePlan`, `grabPlan`,
`fightStyle`, `journeyStops`, `roomGames`, `debugPlan`, `rememberPlan`). `drawStory`
gives `questSetupLine()` / `hubScene()`. Default episode `EPISODE_DEFAULTS`; parked kinds only by `jumpTo`. The four never
import `Episode.ts` or Phaser, so draws run in node (`tests/unit/episodeDraws.test.ts`).

## Grown-ups page

Per sound, word and frame: tries, first-try-right rate, tries since opened, `+n` said
with the helper; colour is the draws' shakiness. Green / Space steps pages: 1 sounds (first sounds
by `firstSoundTag`, one `vowel` row), warm-up, frames, bag, coverage; 2 every word in
play, grey until met, bridge levels; 3 stored words with reasons, `odd` things. Red / Q / Esc /
F9 returns to the scene it came from with its data.

## Voice data

Groups `core`, `phonics`, `nar_<narrator>`, `fighter_<fighter>`, `end_<person>`. One
queue, `DECODE_SLOTS` (12) at a time; background clips take at most `BACKGROUND_SLOTS`
(4) at `low` priority so art and urgent lines are not stuck behind them; `ensure` jumps
the queue at `high`. Boot awaits only the manifest; a fetch is dropped after 15 s wall
clock. VoiceBus waits `ENSURE_TIMEOUT_MS` (4 s), then shows the caption alone for the
line's estimated length. No manifest: mute, captions from `content/voice/lines.json`.

## Dialogue box

Beside the speaker's framed face, top or bottom, whichever covers less of the scene's
`avoid()` (rooms: `RoomScene.keepOut()`). `track(id, where)`: face on the speaker's side,
glow at their feet. `mode(u)`: `show`, `portrait` (face only: banner and recap light their
own words) or `hide` (`uncaptioned()` ids: `letter_*`, `sent_*`). `compact` in battle.
`narrow(u)` (lines that send her walking): a 320 px box, up to four rows, then wider boxes
(`NARROW_WIDER`). A `phonics` line shows Dada Matt's face only when he is in the episode on
her side (`phonicsFace`). The sentence banner (`src/ui/banner.ts`) stretches its band to
its rows (`bannerPanelWidth`, `inkOf`; checker `text-off-panel`). `__ww.texts()` lists
visible texts with `offscreen`.

## Walking rooms

`RoomScene` is the base for the bedroom, entry hall, hub, Debug, Pick, retreat and every
side room. A room's await chain stops when its scene ends (`guard()`, SceneGen); a room
whose yellow or green can interrupt its own chain keeps a `flow` token,
bumped per chain and checked after awaits (Charge, Shifter, Bridge, Rhyme). Shared: `giggle()`, `doorGlow()` /
`sparkleSpot()`, `nearestSpot()` (use it, not a copied reach loop). A spot with `correct:
true` is what F4 walks to. Stick hint: before she first moves, and after `STICK_HINT_MS`
still in a move choice. Player moves one axis at a time against the floor rectangle.

- **Bedroom:** `episode.bedroom` (`drawBedroom`); the waker's `wake_*` lines, the other dad
  (`wake_<dad>_hi`), the helper's `questSetupLine()`, the mood reveal, each
  `BedroomObject`'s `reaction` on green (`src/world/toys.ts`), the door after `DOOR_SPARKLE_MS`.
  Every line after "Wake up!" is told with `tellLines`, which locks nothing. The scene builds the
  showpiece with a `ShowRoom` (all it may touch), sends it `press`, `update` and, on a ride
  (`riding`), her green; everything that can jump is an `Actor`, whose own time a show can stop or
  reverse (`rate`). `__ww.state().room.bedroom` says what it is doing.
- **Hub:** phases `intro → circle → doors → secret → front → leaving`; the story scene's `prop`
  and `circle` spot (`src/world/giftSpot.ts`), doors `a`, `b` and part 2's `counter`. Backdrop
  `hubArt(episode.place)`; away from home the way out is `prop_portal`, lines `away_*`.
- **Entry hall:** `grabPlan()` draws the two words (`pickGrabs`, clear of the right pads and
  the villain's named counter word), then the house plan, then the pictures (`hallObjects`).
  `clue(word, level, help)` (`show` writes letters on the board; `HELP_GAP_MS` after misses).
  Right: `record('grabs')`, `setRampLevel('grab', …)` (`stepLevel`), onto `episode.fetched`.
- **House mood:** `applyHouseMood(scene, villainId, { seed, floor, reveal, calm, avoid,
  floorOnly })`: tint, `decal_<id>` scatter (`scatterDecals`, deterministic per seed, off
  doors and spots, none drawn without a clear place), ambient `fx`. `calm` (live side rooms,
  entry hall) keeps it still while she reads; `floorOnly` for outdoor places. Returns
  `{ revealed }`.

## Minigame pool and rooms

`MINIGAMES`: id, `kind`, scene, pedestal `glyph` / `name`, weight, slots. Only sentence
games take the counter slot. `drawGames`: two fetch games and a counter game, no repeat;
recent games (`recent.games`) weigh `VARIETY.gameWeight`, each kind leans by `LEAN`.
`episodePlans` runs each planner (`PLANNERS`, `PLAN_ORDER`: machine, bridge, shifter,
rhyme, charge) into a `RoomPlan`. Key words: one a sentence by `drawKey` from her word bag
(`BAG_WORDS`), never one the episode asks for elsewhere (the gift, a right pad: `moveWords`,
the warm-up's: `warmup`, another room's), nor one its own sentence prints.
`Episode.counterWord` / `namedCounter` / `counterArt` read the attic's plan.
`tests/unit/plansGolden.*` pins the seeded draws. Overrides: `?game=`, `?games=sentence`,
`?room=<kind>`, `FORCE_PHONICS_ROOM` (`roomGames`).

## Side rooms

`SideRoom`: `wrongTries`, no-fail `wrong()`, `sparkleAnswer`, `ARRIVE_MS`, `INK` / `LIT`,
`sidePlan(scene, slot, kind)`. `HouseSideRoom`: `enter`, `backToHubSoon` / `fadeToHub`,
`recordRead` / `recordModelled`, `bagCopy`, `wordArt`, misses and help kept across F9
(`keepMisses`, `keepAided`). `RoomScene.tell` says a line she may act over (`narrate` and
`speak` lock her out).

What each game does is in `docs/episode-rooms.md`; inside:

- **Sentence:** `tasks`: a side room's two sentences, or the attic's note mended (`blot`) then read
  (`mendedFlow`); hook `nth`, `of`, `smudged`. `listen` skipped on the second and when
  `skipsListening`. Records `words`, `frames`; a `gap` (`drawGaps`, `gapFlow`) `little`.
- **Word machine:** `planMachine`: words from the bag, one family then another, leaning to
  shaky `rimes` and `onsets`, `clusters` of them blends. Tiles (`partsOf`, families.ts) say their sounds
  near her (`onNear`); green → a `letter_<x>_sound` a sound, `rime_<r>`. Wrong: `machine_makes` + `silly_<w>`. Hook `room.machine`.
- **Charge the Spell:** `planCharge` from `CHARGE_WORDS`; `sayAllSounds`, then per rune the
  gesture and the sound (`RUNE_BEATS`), then her green (`cast`). `episode.charged` keeps the
  words. Hooks `room.charge`, `battle.runesFired`.
- **Stretchy Bridge:** `planBridge` from `CROSS_WORDS`, mostly `isLonger`, with `lastSoundPictures`. Each stone's sound is
  held by `voiceBus.hold`; a wrong picture explained by `whereDiffers`. Hook `room.bridge`.
- **Shape-Shifter:** `planShifter`: links through `SHIFT_WORDS`, fresh by `recent.chains`;
  `beatFor` makes each link read it (`wrongPictures`) or fix it (`stonesFor`); right: `morph`. Row,
  entry (`entryOf`) and `rowKeepClear` from `optionRow.ts`, shared with the rhyme room. Hook
  `room.shifter`.
- **Rhyme room:** `RHYME_FAMILIES` (`things` printable, `actions` only shown). `planRhyme`:
  printed word, `shownFor` the cards, `wrongPictures`; yellow `rhyme_listen`. Hook `room.rhyme`.

## Debug mode, dad lock, Dad's buttons

Key 0 (`toggleDebug`) in `DEBUG_ROOMS` (hub, entry hall, every `MINIGAMES` scene) starts
`Debug` from `debugOrigin()`: a pedestal per `DEBUG_GAMES` entry and the door out. A run is
sandboxed: `beginRun` holds the store (`ProgressStore.hold` / `release`), copies `episode`,
plans with `debugPlan`; `backToHub` / `advance` go to `debugBack`, which restores and
checks it off. DOM `#debug-tag`; hook `room.debug`.

Dad lock (`installDadLock`): `Controls` drops every button edge but directions (not on the
grown-ups page), `TextEntry` drops letters, idle help and move-choice prompts wait. DOM
`#dad-lock`; hook `__ww.dadLock(on?)`. `openDadButtons(fn, label, lit)` returns the closer (close on
SHUTDOWN); DOM `#dad-buttons`, bright when `lit`; tests `__ww.dad('yes')`.

## Cast, story, variety

- **Cast:** `drawCast({ hero, recent, recentAllies, recentForms, overrides }, rand)`: dads'
  forms, villain, ally, primary and secondary dads, each avoiding recent picks. Odds
  `CAST_ODDS`. Heights: `adultHeight`, `outfitTall` / `outfitFill` (`DRESS_FILL`). Outfits
  (`outfitFor`, first match wins) feed `castArt` / `castFace`.
- **Story:** `drawStory`: quest line and hub scene variants (always 1 for
  `?cast=default`; the last two sit out while one is left). Ids `hub_<owner>_<n>_<key>`, `quest_<owner>_<n>`; a
  helper without its own uses `ANY_SCENES` / `HOME_QUEST` in the narrator's voice.
- **Variety:** `fresh(pool, recent)` (recent picks sit out while two are left),
  `leastRecent`, `lastRead`, `unreadFirst`. `rememberCast` and `rememberPlan` write
  `recent`: only free draws, never URL-forced ones. Endings: `pickEnding`, the last
  `VARIETY.rotations` sit out; `?ending=<id>`; `endingScript` four barks.
- **Line variants:** `variant(key)` in turn across episodes (variants by `lineVariantKeys`).
  `pickTaunt` says the least-said taunt, at most `TAUNT_MAX` (2); `unsayTaunt` takes one
  back. Names in battle: `BattleCalls` (`src/battle/calls.ts`, `CALLS`): `move` in a gap, `soon` waits for one, `hold` from a choice until her move is named.

## Words and moves

How the bags draw: `docs/content-words.md`; inside:

- **Word bank:** `tag()` gives `units`, `level`, `vowel`, `onset`, `rime`; `wordWeight`, `refill`,
  `distractorsFor` (`isFirm`). `COVERAGE` measured by `coverageRows`.
- **A missed word due back** (M93): `record` writes `due` (word → the `episodes` count it is due by);
  `dueWords` orders them; `src/episode/plans.ts` gives the first to `planMoves` / `planStoryMoves` when a
  pad can ask for it, else the list to `episodePlans`, which takes one: bridge, side sentence, counter.
- **Moves:** `drawGift`, `planMoves` (six choices, `CHOICES_PER_PART` a part, the gift first in
  each, one a little word by `drawLittle`). `ownerFor`: the gift is her hero with the helper's move,
  a teammate's ability word that teammate's move, else her hero with the word's effect. `rightPads`
  keeps the rooms off them.
- **Difficulty:** `helpLevel(recorded, start)` for `grabLevel`, `bridgeLevel`,
  `shifterLevel`, `rhymeLevel`; `rampsAdvance()` gates `skipsListening` and `isFirm`.
- **Recap:** nine cards; past nine, the gift, move words, counter and after, and each side
  room's last word stay; the earliest of the rest fill the rest.

## Progress

Kinds `sounds` (letters, SH CH TH CK), `words`, `spelling`, `frames`, `rimes`, `onsets`,
`grabs`, `little`; bags `bag`, `moveBag`, `padBag`; levels `grabLevels`, `bridgeLevels`,
`shifterLevels`, `rhymeLevels`; `recent`; `littleDue` (the missed little words' due episodes) and
`tries` (first tries by day and game: `src/state/tries.ts`). A missing kind loads empty; a stale
`chargeLevels` is dropped. `topUpBag` adds new words mid-round, drops retired ones. A
`storage` event (another tab) calls `reload()`; a newer build's blob stops this tab
writing; under `hold` it replaces what `release` restores.

## Battle

`BattleScene` owns the clock (`now`), phase, banner and move choice,
and implements every host (`BattleWorld`, `StageHost`, `ChoiceHost`,
`StoryHost`). `BattleSim`: `think()`, `hit()` the one damage path (`HEALTH_FLOORS`,
`PART1_VILLAIN_FLOOR`), projectiles, taunts, `separate()`. `BattleVolleys`:
`useAllFetched()` (each volley opens on `throwChoice`, `throwPlan`), `useCharged()`. `BattleBeats`: combo, `wordFx`, ultimate, `finish`.
`MoveChoice`: pads (`padPlace.ts`: `placeContestPads`, `choiceKeepOff`). `ownerOf(owner,
word)`; `ambience()` (`ARENAS`).

- **Fight styles:** `makeStage(kind)`; `BaseStage` (brawl) does nothing; `RaceStage`,
  `TugStage` (`FlockStage`: dragons for the rope), `ClashStage`, `CookoffStage`, `FortStage`,
  `FlipStage` (a row turned over one by one: targets or lamps), `ChaseStage` (a race with
  `scenery: 'city'`; the three extend `SpotStage`, `spots.ts`: each side held to a spot) place fighters (`steer`), dress the arena, draw
  their meter (`drawHud`), stage `ultimate1`, `counter2`, `finish`, `reformed`. Hooks `battle.fight` /
  `.stage`.
- **Story fight:** the script's beats in order (`storyLine` ids); `StoryStage` holds
  everyone on `STORY_MARKS`, no bars; pads off the props (`storyProps()`); walks are
  `StoryWalk` (real time). `?fight=<id>` forces the style's villain.
- **Free play:** `FreePlay.update(controls, dt, body, open, { green, cast })`; shots capped
  (`FREE_PLAY.maxShots`); never reaches `hit()`. Tests read `__ww.state().play`.
- **Juice:** `flash` at most once per 450 ms, from `FLASH_ALPHA` (half). `fitPicture`:
  `SHAPED_PICTURES` keep their aspect (long side ≤ `PICTURE_STRETCH`), others the square
  slot. The battle's `FpsMeter` measures every 500 ms and moves `fxQuality`.

## Voice build

`lines.json` has one object per line; `voice:lines` refuses duplicate ids. `align.ts` puts word
timings on the shown text, strictly (a misalignment fails the build). Clips install through
`installClip`. The rest: `docs/voice-art-pipeline.md`.
