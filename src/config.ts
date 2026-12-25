/**
 * Design resolution and the numbers every scene agrees on.
 *
 * Kept apart from main.ts because main.ts constructs the game as a side
 * effect, and scenes importing the entry point back would be a cycle.
 */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/** Her walking speed in rooms, design pixels per second. */
export const WALK_SPEED = 330;

/** How close (px, centre to centre) she must be for a spot to light up its green dot. */
export const REACH = 95;

/** The two text faces: rounded (the dialogue box, the hub's gift word, the hall's letter board) and comic (the side rooms' banner and tiles). */
export const FONT_ROUNDED = '"Arial Rounded MT Bold", "Arial Black", sans-serif';
export const FONT_COMIC = '"Comic Sans MS", "Arial Rounded MT Bold", sans-serif';
/** The heavy display face: titles, banners, the speech bubbles, the grown-ups' corner tags. */
export const FONT_HEAVY = '"Arial Black", sans-serif';

/**
 * Draw order. Rooms and the arena sort world objects by their own y between
 * `ground` and `fx`; the named bands sit above.
 */
export const DEPTH = {
  ground: -100,
  floor: -50,
  /** ...y-sorted world objects live between 0 and 10_000... */
  fx: 20_000,
  prompt: 90_000,
  sparkles: 95_000,
  speech: 100_000,
  hud: 100_100,
  overlay: 110_000,
} as const;

/**
 * Who is in an episode. The cast is drawn fresh every episode
 * (`castEpisode`, src/episode/draws.ts, drawing with `drawCast` in
 * src/rules/cast.ts): a villain and an ally from `ACTIVE_CAST`,
 * the dads in random forms and roles. The fixed cast below is the
 * "default episode": what `randomCast: false` plays, and what `?cast=default`
 * (the tests' default) plays.
 *
 * `pickScreens: true` brings back the parked hero → ally → villain picks,
 * which then choose those roles; the dads' forms are still drawn.
 * `randomVillain: true` (with `randomCast: false`) draws only the villain.
 *
 * The cast also picks the scenario (content/battle/outfits.ts): with `ally:
 * 'dada_jason'` it is the chef episode, Julia as chef Julia from the moment
 * she wakes up.
 */
export const EPISODE_DEFAULTS = {
  pickScreens: false,
  randomCast: true,
  hero: 'julia',
  ally: 'ellie' as string | null,
  villain: 'tiamat',
  /** The default episode's waking dad (a person), in his own form; nobody else comes in. */
  primary: 'dada_matt',
  /** The default episode's dads' forms. */
  forms: { dada_matt: 'builder', dada_jason: 'chef' } as Record<string, string>,
  randomVillain: false,
};

/**
 * The active cast (Matt, item 028): who the random draw picks the ally and
 * the villain from, as persons (roster ids without a form). A dad here comes
 * in any of his forms (four Dada Matts, three Dada Jasons). Everybody else in
 * the roster is still defined, reachable by `?ally=` / `?villain=`, and joins
 * the draw by being added here. The dads wake her whatever this says.
 * Good Smaug and good Jormungandr joined the allies in item 194 (Matt), so
 * they are both, as Elsa, Ozymandias and Moriarty are: never her ally and her
 * villain at once. Seraphina, Scar, Meryl, Jasmine and Anna joined the
 * villains in item 199 (Matt), and stay allies the same way. Good Kronos and
 * good Bavmorda joined the allies in item 200 (Matt), and stay villains too.
 * Good Tiamat joined the allies and EvilRilla the villains in item 208 (Matt):
 * everybody but her family is on both lists now, and Santa, an ally only: he
 * has no evil side (Matt, item 223).
 */
export const ACTIVE_CAST = {
  allies: ['dada_matt', 'dada_jason', 'scar', 'ellie', 'seraphina', 'elsa', 'anna', 'jasmine', 'ozymandias', 'moriarty', 'rilla', 'meryl', 'smaug', 'jormungandr', 'kronos', 'bavmorda', 'tiamat', 'santa'],
  villains: ['julia', 'jormungandr', 'smaug', 'bavmorda', 'tiamat', 'elsa', 'ozymandias', 'moriarty', 'kronos', 'seraphina', 'scar', 'meryl', 'jasmine', 'anna', 'rilla'],
};

/**
 * '' (now) is the normal villain draw from `ACTIVE_CAST`; a person's id makes
 * that one every drawn episode's villain, for when Matt asks. The rest of the cast
 * is then drawn as ever, and `recent.villain` is left alone, so the normal draw picks
 * up where it left off. Choice mode's pick, `?villain=<id>` and a `?fight=`
 * written for one villain win over it; `?villain=draw` is the normal draw (the tests').
 */
export const ALWAYS_VILLAIN: string = '';

/**
 * `ALWAYS_VILLAIN`'s twin for the ally (Matt, 2026-12-25, item 223: Santa, for Christmas): a person's
 * id makes that one every drawn episode's ally; '' is the normal draw from `ACTIVE_CAST`. The
 * rest of the cast is drawn as ever (that one is then never the villain) and `recent.ally` is left alone.
 * Choice mode's pick and `?ally=<id>` win over it, as does a villain named by `?villain=`, choice mode or
 * `ALWAYS_VILLAIN` who is the same one; `?ally=draw` is the normal draw (the tests').
 */
export const ALWAYS_ALLY: string = 'santa';

/**
 * Her family are never the villain (Matt, 2026-12-22, item 199): no draw, no
 * fallback and no choice card makes one, whatever `ACTIVE_CAST` says. As
 * persons, so a dad in every form. Their evil sides stay in the roster,
 * reached only by `?villain=`. Evil Julia is the exception (Matt, item 219):
 * Julia's mirror twin, not Julia turned bad.
 */
export const NEVER_VILLAINS: readonly string[] = ['ellie', 'dada_matt', 'dada_jason'];

/**
 * A grown-up (a dad, in any form) stands this tall beside her, everywhere:
 * rooms, battles, VS cards, the victory scene and the podium (item 034: at a
 * dad's roster size, 1.2 to 1.25, lifter Dada Matt and warlock Dada Jason read
 * as only a little taller than her). Since item 093 it is the person's own
 * height, head to soles, in her heights (her picture is 1): his picture is
 * drawn `ADULT_HEIGHTS[person] / ADULT_FILL[art]` tall (`adultHeight`).
 */
export const ADULT_HEIGHT = 1.44;

/**
 * Each dad's own height, head to soles (Matt: Dada Matt 5-10% shorter than
 * Dada Jason, in every form).
 */
export const ADULT_HEIGHTS: Readonly<Record<string, number>> = { dada_jason: ADULT_HEIGHT, dada_matt: 1.33 };

/**
 * How much of each grown-up picture's height is the person, the top of his
 * head (not a hat, hood, horns, goggles or a raised weapon) to his soles,
 * measured in item 093: the mean of three independent measurements (crops on
 * a 1% grid, facial proportions, pixel rows), which agreed within 1% and with
 * a fourth by eye within 2% (`tests/unit/heights.test.ts` checks each against
 * the art's own alpha). New dad art needs its line here;
 * a picture with none counts as 0.96, a bare head.
 */
export const ADULT_FILL: Readonly<Record<string, number>> = {
  char_dada_jason_good: 0.872,
  char_dada_jason_evil: 0.863,
  char_dada_jason_warlock_good: 0.942,
  char_dada_jason_warlock_evil: 0.904,
  char_dada_jason_warrior_good: 0.927,
  char_dada_jason_warrior_evil: 0.883,
  char_dada_matt_good: 0.966,
  char_dada_matt_evil: 0.933,
  char_dada_matt_lifter_good: 0.961,
  char_dada_matt_lifter_evil: 0.965,
  char_dada_matt_cyber_good: 0.963,
  char_dada_matt_cyber_evil: 0.96,
  char_dada_matt_blade_good: 0.973,
  char_dada_matt_blade_evil: 0.939,
};

/** The cast draw's odds (Matt, item 025). */
export const CAST_ODDS = {
  /** The primary dad (the one who wakes her) is Dada Matt this often, else Dada Jason. */
  mattPrimary: 0.6,
  /** The other dad also comes into the bedroom this often. */
  secondary: 0.5,
};

/**
 * How far the help ramps may go (item 067, Matt's ruling: no automatic
 * difficulty). Every per-word help ramp (the warm-up's clue
 * level, the Stretchy Bridge's) still records her level as
 * she plays, for the grown-ups page, but the game gives at most this level:
 *
 * - 1: every ramp stays at its most helpful start (`startLevel`); a
 *   solid sentence frame still plays its listening pass; distractors never
 *   start to share a firm word's first sound or rime;
 * - 2: the ramps may reach their level 2 (her recorded level, up to 2); solid
 *   frames skip the listening pass; firm words get sound-alike distractors;
 * - 3: the ramps go all the way, as before item 067.
 *
 * Matt raises it himself (2 since item 198, 2026-12-22; it was 1); the grown-ups page shows it.
 * `?difficulty=` sets it for a session (tests).
 */
export const DIFFICULTY: 1 | 2 | 3 = 2;

/**
 * Variety across episodes (item 067): how many past episodes each rotation
 * remembers and avoids while another choice is left (always leaving two to
 * choose from). `rotations`: the ally, each dad's form, the house's side
 * rooms, the side-room games, the helper's quest line and hub scene, the line
 * variants and the victory scene (the villain keeps its own 4, item 025).
 * `words`: how many of her latest right-first-time reads weigh `wordWeight`
 * in the bank's draws (src/rules/bank.ts `drawWords`), so last episode's
 * words rarely come straight back; a word she missed keeps its full weight.
 * `gameWeight`: a game of her last episodes weighs this much in the pool
 * (last episode's own sit out while another fits: item 137, `repeatsLast`).
 */
export const VARIETY = { rotations: 2, words: 24, wordWeight: 0.25, gameWeight: 0.35 };

/**
 * New words first (item 198, Matt): every word draw (`need`, src/rules/bank.ts:
 * key words, the counter, pads, the gift, the warm-up, the side games) leans to
 * words she has hardly read and away from those she has read a lot. By her
 * recorded reads alone, so a word added later leads by itself.
 *
 * - `unread`: how much more a word she has never read weighs. Large, for the few new
 *   words stand among some two hundred barely read or missed ones: at 10 they led no draw;
 * - `barely`: the same for one read at most `barelyReads` times;
 * - past that, a word she reads right weighs `barelyReads / reads`, never less
 *   than `least`: the more she has read it, the rarer;
 * - `missed`: a word with a miss among her last six tries weighs this however often
 *   she has read it, never steps back (nor for `VARIETY.wordWeight`), and never waits
 *   for a bag's new round. Over 1, so the short look-alikes (CAT, MAT) keep up with
 *   the words that lead;
 * - `readWell`: a move word read right first time this many times running counts as read well
 *   again, whatever its older misses (M94: one missed move word was drawn so often that a miss
 *   stayed among its six, 3 to 4 times its share);
 * - `due`: a word she misses is due back within this many episodes (M93): each episode has her read
 *   at most one word because it is due, the one due soonest (`dueWords`, src/rules/bank.ts). 0: none;
 * - `refill`: a bag's new round holds every word but these: of the words read
 *   more than `barelyReads` times and not missed lately, only this share comes
 *   back, those she has gone longest without. 1 brings every word back.
 *
 * `{ unread: 1, barely: 1, barelyReads: 2, least: 1, missed: 1, refill: 1 }` turns the weights off; a word missed
 * lately still skips `VARIETY.wordWeight` and the wait for a new round, and a round still
 * ends early for a barely-read word (`bagPool`, src/rules/bank.ts).
 */
export const NEW_FIRST = { unread: 40, barely: 2.5, barelyReads: 2, least: 0.5, missed: 2, readWell: 3, due: 5, refill: 0.34 };

/**
 * When a sentence frame counts as solid, so its sentences skip the listening
 * pass and start on her turn (only from DIFFICULTY 2, item 067). Conservative:
 * at least `tries` answers recorded for the frame and the last `lastRight` of
 * them right first time.
 */
export const SENTENCE_SOLID = { tries: 6, lastRight: 5 };

/**
 * The word machine (item 026): words built per visit, how many of them from
 * the first family before it switches to another, and letter tiles on the
 * floor per word (the right one and silly ones). `weight` is its weight in
 * the rooms' minigame pool (a sentence frame is 1; 2 gives it about every
 * other episode), times how shaky her word families are. `maxUnits`: the
 * longest word it builds, in sounds (item 067; SH is one, FLAME's E none). `clusters`: the fewest
 * and most of a visit's words that start with a blend or a digraph (item 224: STAR, SHIP).
 */
export const WORD_MACHINE = { rounds: 4, perFamily: 3, tiles: 3, weight: 2, maxUnits: 4, clusters: [1, 2] as [number, number] };

/**
 * Charge the Spell (item 053, src/scenes/ChargeRoom.ts): a visit spells
 * `words` words, each a round of `units` (fewest, most) sound units. Matt's
 * round (item 207): the helper says all its sounds, a slot lit per sound; then
 * each rune lights and its sound is said once more, with her, `withMeMs` of
 * quiet after it for her voice to finish, no presses (item 059); then her one
 * green casts the word, which casts itself after `castMs` (dad lock holds
 * both). Nobody judges it, so sounds and words are recorded as modelled. It has
 * no help ramp: the room says every sound. `units` is the game's word length
 * limit; every sound is in play from the start (item 067: no tiers). `weight`
 * is its weight in the rooms' pool (a frame is 1).
 */
export const CHARGE = {
  words: 2,
  units: [3, 4] as [number, number],
  withMeMs: 450,
  castMs: 2500,
  weight: 1,
};

/**
 * The Stretchy Bridge (item 054, src/scenes/BridgeRoom.ts): the word's
 * letters are stepping stones over a gap; stepping on one plays its sound,
 * stretched once, so how slowly she slides is how slowly she stretches the word.
 * `words` per visit, `pictures` on the far bank (the word's included).
 * `slide`: her speed on the stones, a share of her walking speed. A held
 * sound (a vowel, M N L R V Z, S SH TH: `canHold`) is one short natural
 * stretch, `stretchMs` long in all, its 0.2 s fade-out included
 * (src/audio/holdSound.ts), then quiet for as long as she stays on its stone:
 * no repeat (item 085, Matt's call, to revisit once the phonics clips are
 * final; it was 1.3 s and sounded again every 2 s). A stop sound (P T K B D
 * G, and H W Y X CH) plays once, its burst only, each time she steps on;
 * F (Matt's "fuh", item 162) plays its whole clip.
 * Each word has its own help level: 1 = the
 * stones sound themselves; 2 = silent
 * stones, her yellow is a hint (they sound in turn, each
 * stone `replayMs`, a stop sound's `replayOnceMs`: each 250 ms or so longer than its sound, since a hint
 * says the sounds one by one, hunt 14; it was 100 ms), and after a miss they sound; 3 = silent stones, no hint until a miss.
 * The pictures are there from the start at every level (item 207). `startLevel` is a word she has never
 * crossed (DIFFICULTY caps the ramp). `maxUnits`: the longest word she
 * crosses, in sound units (item 067: every short word is in play from the
 * start, no tiers). `longer`: how many of a visit's words are the longer ones at least, with a
 * blend or a digraph (item 224). The far bank's other pictures may be longer: she does not
 * read them. `weight` is its weight in the rooms' pool.
 */
export const BRIDGE = {
  words: 3,
  longer: 2,
  pictures: 3,
  startLevel: 1 as 1 | 2 | 3,
  maxUnits: 4,
  weight: 1,
  slide: 0.55,
  stretchMs: 600,
  replayMs: 850,
  replayOnceMs: 560,
};

/**
 * Every episode has one of the phonics games (Charge the
 * Spell or the Stretchy Bridge, item 054, drawn by weight) behind one of the
 * two side doors. Off, each is only its weight in the pool. A test URL that
 * picks its own games (`?games=sentence`, `?game=`) is left alone;
 * `?room=charge` or `?room=bridge` forces that one anyway.
 */
export const FORCE_PHONICS_ROOM = true;

/**
 * The home warm-up (item 033, src/scenes/EntryScene.ts): "Before we head out,
 * let's take the ..." in the entry hall. Each word has its own level on a
 * ramp, a phonics clue that never says the word (amendment 1549) nor a
 * letter's name (item 137): 1 and 2 = the sounds, unit by unit (NG SH CK LL
 * one sound each: item 085), the letters shown; 3 = the sounds, blank boxes. `startLevel` is where a word she has
 * never grabbed starts; right first time moves a word up a level, a miss on
 * its first try moves it down (recorded always; DIFFICULTY caps the level the
 * hall gives). From `helpAfter` misses the clue is the slow sound-out, letters
 * shown, never blended. `objects` pictures stand in the hall. `maxUnits`: the
 * longest word she is asked to grab, in sound units (item 067); the other
 * pictures may be longer.
 */
export const GRAB = { startLevel: 1 as 1 | 2 | 3, helpAfter: 3, objects: 9, maxUnits: 4 };

/**
 * The word bank's draws (item 037, src/rules/bank.ts). A word is `solid` at
 * or under this shakiness (about one miss in four recent first tries, after
 * three or more); `firm` is when a room's other pictures and the other move
 * pads start to share its first sound or rime (from DIFFICULTY 2). Every
 * familiar word is in play (item 067: no level gate); the decoding games keep
 * to short words by their own `maxUnits` / `units`.
 */
export const BANK_DRAW = {
  solid: 0.3,
  firm: 0.35,
};

/**
 * How shaky an item is (ProgressStore `shakiness`, 0 solid .. 1 often missed):
 * an unseen item counts as `unseen`, fairly shaky, so new things get
 * introduced; fewer than `solidAfter` recent tries is not enough to call it
 * solid (the misses' share is blended toward 0.5 below it); and nothing seen
 * is ever under `floor`, so a solid word still comes up now and then.
 */
export const SHAKINESS = { unseen: 0.7, floor: 0.05, solidAfter: 3 };

/**
 * How much more likely the villain's own named counter word is than any
 * other, when it is in the bag (src/rules/rooms.ts): the named items (Evil
 * Tiamat's Magic Hat swallowing her storm) are the best-staged defeats, so
 * they come up a bit more often, without breaking the bag. Item 067 doubled
 * the pool (every level in play, 109 pictured words where 51 were open), so 3
 * became 6 to keep the same share. Matt kept it at 6 (docs/rulings.md).
 */
export const NAMED_COUNTER_BOOST = 6;

/** How much more a spell-sounding word weighs as a caster's gift (item 038, src/rules/moves.ts `drawGift`). */
export const CASTER_SPELL_BOOST = 25;

/** How much a wrong pad that has had its turn this round weighs against one still in the pad bag (src/rules/moves.ts `padWeights`). */
export const PAD_SHOWN_WEIGHT = 0.05;

/** How many of her latest grabs the entry hall's next pick keeps clear of, while another word will do: three episodes' (item 067; two a hall since item 207; src/rules/grab.ts `pickGrab`). */
export const RECENT_GRABS = 6;

/** How much likelier a victory scene that fits the cast is (src/rules/endings.ts `pickEnding`). */
export const FIT_WEIGHT = 3;

/**
 * The tallest a non-grown-up stands beside her outside battles, in her
 * heights (src/episode/cast.ts `castScale`; hunt 11, M73; it was 1.3). Every
 * scene makes room for chef Dada Jason's 1.65.
 */
export const CAST_SCALE_MAX = 1.7;

/** How long in the bedroom (ms, after the news) before the door starts to sparkle. */
export const DOOR_SPARKLE_MS = 12_000;

/** Pad face colours, as a child sees them. Rules code talks in these names, never A/B. */
export const PAD_COLOR = {
  green: 0x44d95a,
  red: 0xe8483f,
  blue: 0x3d7fe0,
  yellow: 0xf2c43d,
} as const;

export type PadColorName = keyof typeof PAD_COLOR;

/** Standing still this long brings the stick hint beside her (the rooms before she first moves; the battle's move choice, item 043). */
export const STICK_HINT_MS = 4000;

/** Nothing happening in a walking room for this long offers the prompt again (ms, `RoomScene`). */
export const IDLE_REPROMPT_MS = 15_000;
/** Quiet seconds before the battle's partner says which word to find again (`src/battle/moveChoice.ts`). */
export const CHOICE_REPROMPT = 10;
/** Quiet seconds before a story fight's grab line is said again (`src/battle/story/walk.ts`). */
export const GRAB_REPROMPT = 10;
/** How long the bedroom's "Wake up!" waits for her green before she pops out by herself (ms). */
export const WAKE_WAIT_MS = 6000;

/**
 * The beat after each sound when a word is sounded out unit by unit (ms): the entry
 * hall's clue, Charge the Spell's sounds, the rhyme room's plate, the Stretchy Bridge's
 * picked picture, the Shape-Shifter's picture word, and the listen-through page (listen.html) (hunt 11: 160 ms ran the
 * sounds together). The sentence room's key-word sound-out keeps its own 450
 * (`LETTER_GAP_MS`), the entry hall's help 700 (`HELP_GAP_MS`).
 */
export const SOUND_GAP_MS = 400;

/**
 * Free play (item 060): green jumps, blue / red / yellow cast, wherever she is
 * free to move and no answer is open (`src/fx/freePlay.ts`). Pure play: it
 * never touches a fight or an answer.
 *
 * - `maxShots`: live shots at once; one more pops the oldest early.
 * - `chargeMs`: a cast button held this long charges a big shot (shorter is a tap);
 *   `fullChargeMs` is fully charged.
 * - `jump`: launch speed and gravity (px/s, px/s²); holding green softens gravity
 *   (`holdGravity`, a share) for up to `holdMs`, so a hold goes higher and floats down.
 * - `shotSpeed`, `shotLifeMs`: how fast and how long a shot flies.
 */
export const FREE_PLAY = {
  maxShots: 10,
  chargeMs: 260,
  fullChargeMs: 900,
  jump: { speed: 560, gravity: 2600, holdGravity: 0.38, holdMs: 420 },
  shotSpeed: 760,
  shotLifeMs: 900,
};

/**
 * The victory scene's beats of quiet (ms, `src/scenes/EndingScene.ts`): time to
 * take the scene in before the first line, a breath between lines, a moment
 * after the last. With its four lines and the fades the scene runs 11–24 s
 * (asserted over drawn casts, tests/unit/endings.test.ts); item 207 halved them.
 */
export const ENDING_PAUSE = { intro: 1200, between: 700, outro: 1200 };

/** The victory recap: how long the finished cards stand after its last line, before the victory scene, ms. */
export const RECAP_LOOK_MS = 1500;

/**
 * Battle 1's villain health floor (hunt 11, M63): the lowest the simulation may
 * knock the villain, as a fraction of max. It starts at `start`, so the opening's
 * volleys and runes cannot use it all up; each super and the combo lower it by
 * `step` before they land (so each takes a visible bite), never below `end`,
 * where it sits for the ultimate. Part 2's floor is `HEALTH_FLOORS.main`.
 */
export const PART1_VILLAIN_FLOOR = { start: 0.75, step: 0.12, end: 0.45 };

/**
 * The battle's other health floors, as fractions of max (`src/battle/sim.ts`,
 * `src/battle/beats.ts`): `main`, the least the simulation leaves the hero always
 * and the villain in part 2; `heroFloored`, the heroes' floor once part 1's
 * ultimate lands, which knocks them down to `heroFlooredHp`; `villainFinish`, the
 * villain's through part 2's finish, until the last hit takes it to 0.
 */
export const HEALTH_FLOORS = { main: 0.3, heroFloored: 0.06, heroFlooredHp: 0.08, villainFinish: 0.06 };

/**
 * The least time between two of a charged word's runes in the battle, s (hunt
 * 11, M62): back to back, each still waiting for its own sound.
 */
export const RUNE_GAP = 0.5;

/**
 * A battle part between its beats, s (item 207, shortened: she watches there): after a move choice, between the
 * bag's volleys (every fight's, the story fight's too), and before the villain's ultimate. The fight stops only for a
 * choice (item 214): the bag's words wait till she picks the right one (item 209), Charge's and the counter's never.
 */
export const BATTLE_PACE = { afterChoice: 1.8, fetchGap: 0.8, beforeUltimate: 2.2 } as const;

/**
 * The beat between one battle rune's sound ending and the next rune's sound
 * starting, ms (hunt 12, M83: back to back, F-R-O-G played -20 to 15 ms clip to
 * clip, the word nearly blended; about 1 s on a four-rune word). On the page clock
 * from the clip's end (BattleScene `waitHeard`; the battle's frame clock ran it 185
 * to 225 ms, item 197), as the clips' own length is at test speed (the harness plays
 * them that many times faster), so it is 250 ms at real speed and the checker's
 * `sound-gap` measures it; not cut by `?battle=short`.
 */
export const RUNE_SOUND_BEAT_MS = 250;

/**
 * The Shape-Shifter (item 096, src/scenes/ShifterRoom.ts): the villain's
 * polymorph spell walks a creature down a chain of pictured CVC words, one
 * letter changed a link (CAT, BAT, BAG, BUG, MUG). `links` per visit (a
 * shorter chain where the bank has no longer one; `minLinks` at least, else
 * the room plays a sentence game). `options`: pictures (read it) or letter
 * stones (fix it) standing in the room, the answer's included. Each word has
 * its own help level: 1 = the changed letter lit and each stone sounds as she
 * comes near it; 2 = lit, silent stones; 3 = nothing lit. Yellow sounds the
 * changed letter (read it) or the stone in reach (fix it) at any level.
 * `startLevel` is a word she has never met there (DIFFICULTY caps the ramp).
 * `weight` is its weight in the rooms' pool. `recentChains`: the chains it
 * remembers across episodes (hunt 7, M36), a rotation of their own: a chain
 * sharing a link with one of them waits, where the pool allows. `wordChains`
 * (item 126, Matt's pick 2b): a chain holding a word of the last few chains
 * waits too, and to let one in "the most places changed" gives way (six was
 * nearly every word, so nothing waited). `wordsOut` (item 157, Matt's call): no
 * word of the last few chains at all, a shorter chain first (only where none
 * fits does the whole pool come back): MAN fell from 40% of visits to about 23%.
 */
export const SHIFTER = {
  links: 4,
  minLinks: 2,
  options: 3,
  startLevel: 1 as 1 | 2 | 3,
  weight: 1,
  recentChains: 6,
  wordChains: 2,
  wordsOut: 3,
};

/**
 * 3 episodes in 7 have a
 * Shape-Shifter behind door b, never two running (beside FORCE_PHONICS_ROOM's game behind door
 * a); the others a fetch sentence frame, the word machine or the rhyme room there. `afterOne`
 * is the chance in an episode after one that had it, `afterNone` after one
 * that did not. Item 137 (games rotate strictly): never twice running, so
 * `afterOne` is 0 and it is in 3 episodes of 7 in the long run. 0 and 0 turn it off (door b from the pool); 1 and 1 force it
 * every episode. A test URL that picks its own games (`?games=sentence`,
 * `?game=`) is left alone; `?room=shifter` forces it anyway.
 */
export const SHIFTER_ROOM = { afterOne: 0, afterNone: 0.75 };

/**
 * The rhyme room (item 139, src/scenes/RhymeRoom.ts): `rounds` a visit, each
 * from a different word family (fewer where the episode leaves too few free;
 * `minRounds` at least, else the room plays a sentence game). Each round shows
 * two rhyming words, said, and prints a third, unsaid; three pictures stand in
 * the room, the printed word's and its two wrong ones (`wrongPictures`). Each word has its own help level:
 * 1 = the helper sounds the printed word out, then asks; 2 and 3 = sounded out
 * only on yellow (yellow sounds it out at any level). `startLevel` is a word she
 * has never met there (DIFFICULTY caps the ramp). `weight` is its weight in the
 * rooms' pool: drawn, it is behind door b in the episodes without the Shape-Shifter,
 * beside the fetch sentence frames and the word machine. `redraws`: how many
 * times a visit's draw is made again when it comes out short (item 155). `maxUnits`: the longest
 * word printed, in sound units; `clusters`: the fewest and most of a visit's printed words that
 * start with a blend or a digraph (item 224: SLED, SHIP).
 */
export const RHYME = { rounds: 3, minRounds: 2, startLevel: 1 as 1 | 2 | 3, weight: 2, redraws: 8, maxUnits: 4, clusters: [1, 2] as [number, number] };

/**
 * A villain's story fight (item 126, Matt's pick: Evil Smaug's in half his
 * episodes; `storyFight` on the roster entry): its chance in an episode he is
 * drawn as the villain, after his last such episode played it (`afterOne`) or
 * his own style (`afterNone`), a half in the long run. Before an ally's nudge
 * (chef Dada Jason's cook-off), which it takes the place of.
 */
export const STORY_FIGHT = { afterOne: 0.25, afterNone: 0.75 };

/**
 * The little words (item 206, content/phonics/little.ts; src/rules/little.ts).
 * - `sentence`: how often a sentence room blanks a little word instead of asking for its last word;
 * - `steady`: right first tries in a row before one wrong word is a look-alike, and before all
 *   are (the second only from DIFFICULTY 3);
 * - `rest`: the last few she was asked for weigh `VARIETY.wordWeight`;
 * - `due`: the episodes within which a little word she missed is asked for again (item 224). It is asked at
 *   the next chance whatever this says; `due` only orders the ones she has missed;
 * - `litMs`: how long a hint keeps the right word lit.
 */
export const LITTLE = { sentence: 1 / 3, steady: [2, 4] as [number, number], rest: 4, due: 2, litMs: 2600 };

/**
 * Power names said aloud in battle (item 206, src/battle/calls.ts). A call never talks over a
 * line, never cuts one off, and waits while a word choice is open. Milliseconds of real time, but `taunt`.
 * - `breath`: quiet since the last line of any kind before a call may start;
 * - `repeat`: a fighter says the same name again only after this long;
 * - `moveWait`: a big move's name waits up to this long for a gap, still on that move;
 * - `turn`: the side that spoke last needs this long a quiet, so the other side's name goes between;
 * - `superWait`: a combo's, a finisher's or a counter's name (`soon`) waits up to this long for its gap (longer than any director's line and a breath), as long again for each name ahead of it, then is let go;
 * - `cryGap`: between two roars, cackles, growls or grunts of one side;
 * - `cryLead`: a villain's cry before the name it goes with;
 * - `grunt`: the chance a small move has a grunt or a "Hyah!";
 * - `taunt`: game time between two taunts, least and most (5 to 9 s before the names took their gaps);
 * - `choiceWait`: a word choice waits at most this long for a name to finish.
 */
export const CALLS = { breath: 700, repeat: 15_000, moveWait: 2400, turn: 1700, superWait: 4500, cryGap: 5000, cryLead: 450, grunt: 0.16, taunt: [9000, 14_000], choiceWait: 900 } as const;
