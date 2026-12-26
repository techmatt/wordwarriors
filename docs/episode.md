# Playing an episode

One episode as she plays it, with the knobs and dev URLs for each step. The side rooms'
games and the fight styles: [`docs/episode-rooms.md`](episode-rooms.md).

Selection is walking: her hero walks to a thing and green picks it. All on-screen text is
upper case. Yellow (Tab) says the last instruction again, or hints.

## The steps

1. **Title:** green starts; a grown-up's **3 / blue** starts *Choice mode* (below).
2. **Bedroom.** A dad wakes her ("Wake up, wake up!"); green jumps her out of bed (after
   `WAKE_WAIT_MS`, 6 s, she wakes anyway). Half the time the other dad comes too. The news:
   the ally is here, the villain is coming. The room darkens under the villain's mood
   (`house` on the villain); the villain is heard, not seen (one of its first three
   `BEDROOM_TAUNTS`, `src/rules/story.ts`). No reading: toys do
   silly things on green from the moment she is up, while the news is told. The room is the one she
   has gone longest without (`src/rules/bedrooms.ts`): her own, or a magic one with a big showpiece
   (snow globe, cauldron, robot, egg, jetpack, vine, carpet and lamp, clock), whoever the cast is. The door shows for the waker's entrance and again once the news is
   told, hers at once as the helper names the **quest** ("Find the door!" only if she has
   not walked off herself; a ride's landing starts that count again); it sparkles after `DOOR_SPARKLE_MS` (12 s).
3. **Entry hall warm-up** (`src/scenes/EntryScene.ts`). `GRAB.objects` (9) pictures, no
   words. The helper asks for two, one after the other ("let's grab the..."), with a clue by
   the word's level, never the word nor a letter's name: levels 1-2 the sounds by unit as a board
   fills in each letter; level 3 the sounds over blank boxes. Right: the word said, into her bag as
   a battle item; after the second the front door appears. Wrong: "That's the... CAT! We need
   the..." and the clue again; from miss `GRAB.helpAfter` (3) a slow sound-out, letters shown.
   Words up to `GRAB.maxUnits` (4) units, never MOM or DAD; no room or pad asks for either again
   that episode. A grab is exposure (store `grabs`).
4. **The hub (quest place).** The helper's place (else the house), laid out like the
   house. The helper (ally, or the waking dad) plays a story scene
   (`content/house/scenes.ts`) giving her a **gift word**: said, then found written over one
   of two spots (`giftPads`; a magic circle for a spell, else a fitting pickup), a miss told as
   at a move choice. It is her first battle move. Then the side doors pop out. **A door she
   cannot use yet is not there at all**: every door appears, with a reveal, as it opens.
5. **Side rooms**, each a minigame from the pool: [`docs/episode-rooms.md`](episode-rooms.md).
   A finished room hangs its prize on its door; with both done the front door appears.
6. **Battle part 1** runs itself (she can steer; green hops), three **move choices** a part
   (`CHOICES_PER_PART`): the fight freezes, 2-3 word pads glow, the partner says which word;
   she walks onto it and presses green. A wrong pad fires nothing ("That wasn't ZAP, that was
   HUG! Find ZAP!") until she is right. The first, straight after the opening, is the gift
   word. A pad casts a teammate's move that answers to the word, else the word's own effect.
   One of the six, either part's last, asks for a little word ("Quick, find THEY!"): her own
   super fires. Between them her bag, a volley a room: "Throw the FLAG!", and she picks that word
   from two or three on the same pads (`planThrows`); it flies, the room's others after it. Then
   Charge's words, or the combo. The ultimate ends it: "Too strong! Retreat!"
7. **Hub, part 2.** A secret door (the attic, or the place's secret room) holds the
   villain's counter sentence (`TIAMAT RUNS FROM THE BUS`, drawn each episode), damaged: she
   mends it, then reads it.
8. **Battle part 2:** the counter, its word said and thrown by itself, beats the ultimate
   (a swarm of its picture: "NOT THE BUS!"), her third word is the finishing move, and the villain turns good.
9. **Victory**: the recap on a podium: she on top, her ally (or the waking dad) left, the
   villain right; with an ally the waking dad cheers on the grass left (`podiumCheer`), the
   other dad, if he came, right. At most nine cards (gift, move words, counter and each
   room's last word always stay; `recapWords`), popping in one after another with its
   picture as its word is said, no press. After a short look (`RECAP_LOOK_MS`) comes the
   **victory scene** (`content/house/endings.ts`; random, never last episode's): the reformed
   villain and everyone do something nice, four voiced lines, about 16 s. Then **THE END**
   (`src/scenes/TheEndScene.ts`): the hub, her heroes bouncing, a fanfare, no voice. Only
   **Dad's 2** plays again (cue `PRESS 2 TO GO AGAIN`).

A journey map shows before each battle, the trip home and the victory.

**Bags.** Key words (side rooms and attic) come from her **word bag**, the pads' action words
from her **move bag**: without replacement, kept with her progress; a word leaves only when read
right first time, and a dev `?scene=` jump spends nothing (`docs/content-words.md`). Frames repeat on
purpose (sight words).

## Who is in an episode

Drawn fresh each time (`src/rules/cast.ts`):

- **Active cast:** `ACTIVE_CAST` in `src/config.ts`, as persons, allies and villains; adding a name
  switches it on, and anyone else plays by `?ally=` / `?villain=`. No family member (Ellie, the dads)
  is ever a villain (`NEVER_VILLAINS`) but Evil Julia, Julia's mirror twin.
- **Villain:** any active one, equally likely, her last four sitting out, never last episode's. If
  `ALWAYS_VILLAIN` (`src/config.ts`; now empty) names one, always that one, her rotation left as it was.
- **Costume:** Evil Julia's starting one of four (`drawLook`, `src/rules/looks.ts`), all four before any comes again.
- **Ally:** an active ally who is not the villain. If `ALWAYS_ALLY` (`src/config.ts`; now empty) names
  one, always that one and never also the villain, the rotation left as it was; her card and `?ally=` win.
- **Dads:** the waker (narrator with no ally) is Dada Matt 60%, Dada Jason 40%
  (`CAST_ODDS`, no memory); half the time the other comes too. A dad already ally or
  villain takes no other role; if both are busy the ally dad wakes her.
- **Forms**, one per dad per episode: Dada Matt builder / weightlifter / cyberdecker /
  spell-blade; Dada Jason chef / warrior / warlock (`docs/content.md`, *A dad's form*).
- **Quest:** the helper's place (`content/house/quests.ts`), else home.
- **Outfit:** some allies dress her to match: `OUTFITS`, `content/battle/outfits.ts`.

**`EPISODE_DEFAULTS`** (`src/config.ts`): `randomCast: true` draws as above; `false` plays
the fixed default (Julia, Ellie, Tiamat, Dada Matt the builder waking), which
`?cast=default` also plays and the tests use. `pickScreens: true` brings back the parked
pick screens.

### Choice mode

An episode a grown-up turns on (also how Matt tries a character), never offered nor a reward.
**3 / blue on the title** (`3: CHOOSE!` top right), or in the bedroom, where blue is hers, **Dad's 2**
until she leaves (`PRESS 2 TO CHOOSE`, live under dad lock): that episode is dropped and its draws
leave her rotations (`forgetCast`, `src/episode/draws.ts`). Two pick steps (`episode.choice`,
`src/scenes/PickScene.ts`): cards of every active ally, then every active villain but her ally. The
card in reach says its name in that character's voice; green chooses, red goes back, yellow repeats.
A dad's card is the person; his form is drawn as usual. Then a normal episode. Her play counts; her
picks stay out of `recent.ally` / `recent.villain`; what the episode drew itself is remembered.

### Cast URLs

These hold for every episode that session.

| URL | Does |
| --- | --- |
| `?seed=7` | Seeds the draws (`seedRands`, `src/episode/draws.ts`): `castRand` (cast, quest, variants, fight style), `planRand` (rooms, games, words, victory scene). Only a load's first episode replays exactly; in-scene randomness is unseeded; without it every draw is `Math.random` |
| `?cast=default` | The fixed default episode (`cast=random` draws even with `randomCast: false`) |
| `?hero=`, `?ally=dada_matt_lifter`, `?villain=dada_jason_warlock` | A role by roster id; a dad's bare id is his own form; `ally=none` |
| `?villain=draw` | The normal villain draw, whatever `ALWAYS_VILLAIN` says (the tests' harness adds it); `?ally=draw` the same for `ALWAYS_ALLY` |
| `?villain=julia&look=robot` | Evil Julia's starting costume: `shadow`, `robot`, `raven`, `midnight` |
| `?form=cyber,warrior` | Dads' forms: `builder` `lifter` `cyber` `blade`; `chef` `warrior` `warlock` |
| `?primary=dada_jason` / `none`, `?secondary=1` / `0` | Who wakes her; whether the other dad comes |
| `?place=forest_gym` / `home` | The quest place |
| `?words=new`, `?words=tree,ham` | Every word draw leans to `NEW_WORDS` or those named (`favourWords`, `src/rules/bank.ts`) |
| `?fight=sky_race` | The fight style (`content/battle/fights.ts` ids); `smaug_story` forces Evil Smaug's story fight |

## Grown-up controls

**Grown-ups page:** F9, the menu, or hold LB + RB 2 s on the title. There, F8 twice erases all
progress; Esc, Q or F9 goes back.

### The menu

Esc, or a click on the small faint gear in the bottom left corner, over any screen but the grown-ups
page, dad lock or not (`src/menu/`; Math Warriors has the same one). Only the mouse presses anything in
it; no key or button of hers opens it, and in a full-screen browser Esc may only leave full screen.
Everything behind it stands still, voices and music too, and goes on exactly where it was
(`src/menu/pause.ts`): what has to wait too and is not on a scene's clock goes by its `gameNow` and
`gameTimeout`, not `performance.now` and `setTimeout`.

1. **Keep playing**; Esc too.
2. **Back to her episode**, only in a game picked below: out of it at once; **Back to the title** where
   no episode waits. What she finished stays recorded, the question she was in does not.
3. **New game:** another episode from the title, with a new cast (`ALWAYS_ALLY`, `ALWAYS_VILLAIN` hold).
4. **Pick a game:** one learning game or fight style at one level, any level it has whatever `DIFFICULTY`
   says (`ASIDE_GAMES`, `src/episode/asideGames.ts`); then her own screen again, the menu open.
5. **Pick characters:** choice mode (above), from any screen, and straight into that episode.
6. **Grown-ups page.**

New game and Pick characters ask "Leave this episode?" when one is under way; it does not come back.

**Pick a game is a side trip** (`src/episode/sideTrip.ts`): her episode waits as it stood, and goes on at the
start of the step or room she was in (a battle from its start). A game is played as its room plays it, with
today's cast; a fight is the second battle by itself, the one she wins, with the warm-up's two words in
her bag, and a style that belongs to somebody brings them in. What she answers is recorded as ever, marked in
`tries` (`src/state/tries.ts`), and nothing she is asked in her next episodes changes for it: rotations, word bags,
due words and help levels are put back, and the draws leave its answers out (`apart`, `docs/storage.md`).
Her episode is in her save meanwhile (`src/episode/keep.ts`): after a reload the title has its cast, and
green goes on with it. Any other reload starts a new episode, as ever.

### Dad lock

Backquote / tilde toggles it anywhere (`src/input/dadLock.ts`); a 🔒 badge, no words,
bottom-left beside the gear. She can walk, but no button or key does anything (F-keys still work) and
timed re-prompts hold; off again, play carries on.

### Dad buttons

Keyboard **1** = no, **2** = yes (`openDadButtons`, `src/input/dadButtons.ts`). Always
live, dad lock included. No game asks him: only the bedroom (2: choice mode) and
THE END, where 2 is the only way on; the cue sits bottom-right.

### Minigame debug mode

Key **0** (or numpad 0) toggles it in a game room (hub, warm-up, side rooms, attic), in real play, dad
lock or not. The Debug scene (`src/scenes/DebugRoom.ts`) has one pedestal per pool game (the sentence
frames share one): green plays it on a fresh plan; finishing returns with a ✔ (0 or F2 in the game
returns without). The open door, or F2, leaves debug and moves on (that is not sandboxed); 0 in the
debug room turns it off and restarts the room. Nothing played counts (`src/episode/debug.ts`): the
store is held, and the episode and the draws' memory restored. In a game picked in the menu 0 does nothing.

### Free play

Wherever she can move and no answer is open, green jumps and blue (3), red (Q) and
yellow (Tab) cast; a button that means something there keeps its meaning. Dad
lock silences it; knobs `FREE_PLAY` (`src/fx/freePlay.ts`).

## No letter names

No clue or hint says a letter's name (names beside sounds confused her; X-RAY is the one exception:
`docs/rulings.md`): `soundLines`, `src/rules/soundOut.ts`. A long vowel's sound
(`letter_long_e_sound`) is a sound, not a name.

## Dev keys and URLs

**F2** skips the step; **F4** answers right (Charge: casts; the Bridge: across in one go, then the
right picture). A `?scene=` step
gets the episode it would have had by then (gift given, rooms done, bag filled).

| URL | Opens |
| --- | --- |
| `?scene=bedroom` / `grab` | The wake-up / the entry hall's warm-up |
| `...&bedroom=ice_palace` | That bedroom, picked or not (`julia`, `wizard_tower`, `robot_workshop`, `dragon_nest`, `hero_base`, `jungle_treehouse`, `desert_palace`, `clock_tower`), in any URL |
| `?scene=house` / `&part=2` | The hub; part 2 has the attic door |
| `?scene=room&slot=a` (`b`, `counter`) | A side room; `counter` is the attic |
| `...&game=word_machine` | `game=` puts that game behind door a, in any URL |
| `...&room=charge` | `room=charge` / `bridge` / `shifter` / `rhyme` forces that room behind door a (b when `game=` holds a; `shifter` takes a and moves the game to b), in any URL |
| `?scene=battle&part=1` (or `2`) | A battle; `&charged=flag,vet` fires those words (default: the plan's Charge room's) |
| `?scene=victory&read=cat,sun,julia` | The recap of those words, then the victory scene |
| `?scene=victory&ending=boat` | Straight to that victory scene |
| `?scene=theend` | THE END |
| `?scene=pick`, `?scene=parent` | The parked hero pick; the grown-ups page |
| `?scene=sound` / `blend` / `picture` / `spell` / `alarm` / `retreat` | Parked steps |

Extras: `little=they` (battle 1's little word), `blank=was` (a gap); `fetched=net,fan` (battle items); `warmup=1` (the warm-up's words
fetched too); `nojourney`; `difficulty=2`; `grab=king` (its first);
`sentence=no_match_for_the:octopus` (frame and key word: the attic's for a counter frame,
door a's with `game=sentence:<frame>`); `bridge=mom,dad` (door a's bridge words, with
`room=bridge`); `prep=sound,blend`; `games=sentence` / `all` (the pool; tests default to
`sentence`). Test-only (`voice=instant`, `battle=short`, `hooks=1`): `docs/testing.md`;
`qa=1`: `docs/tools.md`, *The bug-hunt checker*.

## Difficulty and variety

Matt's ruling: **no automatic difficulty**. Every help ramp records her level (`grabLevels`,
`bridgeLevels`, `shifterLevels`, `rhymeLevels`, frames' and words' first tries; Charge has
none) for the grown-ups page, but the game gives at most **`DIFFICULTY`** (`src/config.ts`):

- **1, base:** every ramp at its most helpful start; solid frames still play the
  listening pass; firm words' distractors start with other letters.
- **2 (now):** recorded levels up to 2; solid frames skip listening; firm words get a
  sound-alike distractor (CAT beside HAT).
- **3:** the ramps go all the way.

A miss (or a hint, where a room counts one) steps a word down from the level she was given,
so the help is back the next time it comes up; the next try after a miss gets no sound-alike.

`?difficulty=` sets it per session. A new ramp goes
through `helpLevel` or `rampsAdvance` (`src/rules/difficulty.ts`) and is listed here; its
unit test uses `withDifficulty` (`tests/unit/difficulty.ts`); browser specs pass
`?difficulty=` (`bridge`, `entry`, `sentenceread`, `soundout`, `smoke`).

**Words by length, not level.** Every familiar bank word plays from the first episode.
Recognition roles (key words, counter, pads, gift, fetches, recap) take any word; sound-out
games keep to short words in sound units: `GRAB.maxUnits`, `BRIDGE.maxUnits`,
`WORD_MACHINE.maxUnits`, `RHYME.maxUnits`, `CHARGE.units`, `SHIFT_WORDS` (CVC). Within that length three
rooms ask for blends and digraphs (item 224): `BRIDGE.longer` a visit at least, `WORD_MACHINE.clusters` and
`RHYME.clusters` a visit from and to.

### Variety across episodes

Each rotation keeps recent picks in the store (`recent`, `src/rules/recent.ts`; counts in
`VARIETY`) and avoids them while two choices are left (one, for forms and line variants): the ally,
each dad's form, the villain, quest line, hub scene and line variants, the victory scene, the side
rooms, the games, the warm-up's last 6 words. Games rotate strictly (`docs/rulings.md`; fetch frames
count as one; `repeatsLast`, `recent.last_games`), so door a alternates Charge and the Bridge. Bedrooms
go round strictly too: one she has never had, else the one longest ago. A game
of her last two episodes weighs `VARIETY.gameWeight`; her latest right-first-time reads
(`VARIETY.words`) weigh `VARIETY.wordWeight` in every word draw, and **new words lead** (`NEW_FIRST`):
`docs/content-words.md`, *Key words and the word bag*. The cast is remembered as she walks into the
bedroom, rooms and games once the plan is made; a fixed cast, an override, a `?scene=` jump or
URL-forced games are not.
