# Rulings (Matt)

Matt's standing calls that no other doc holds. The design law is in `CLAUDE.md`
(*Standing design rules*); how to apply a tuning request is in `docs/content.md` (*Matt
says X → run Y*). A call made on a bug hunt keeps its id (`M<n>`), which code comments
cite (an id not here was superseded); the open hunt's table is in `docs/qa-findings.md`.
"Kept" is a ruling too.

## Words

- **Phonics first**, erring toward phonetic variety; a word may use sounds not taught yet (`UNTAUGHT_SOUNDS`).
- **The bank has enough variety.** No new words unless Matt asks; a rare or ambiguous word
  is stored (`STORED_WHY`), not deleted. XRAY stays X's first word, live. MAT stays a
  bridge word, though it sounds like "Matt". Plural key words may come later.
- **Words are used broadly.** A word heard in any line, shown anywhere on screen (a toy, a
  sign, another room's picture) or belonging to a character is no reason to keep it out of a
  draw, weigh it down or reword a line: Evil Kronos may be scared of the CLOCK. What stays,
  and nothing more:
  - the exact word she is being asked to read at that moment is neither said nor printed
    (`tests/unit/rules.test.ts`, `leakIssues`);
  - an episode asks for each word once (the warm-up, the gift, the right pads, the rooms),
    but for a throw (*Throwing is reading*);
  - two pictures that could both be right never
    stand together; no frame that reads wrong as English;
  - by name: BED (the bed she wakes in and presses green on: never a key word or the counter,
    `notKeys`), a counter room's painted things (M85), a door sign's glyph (M84), Charge's
    gestures (below) and a new decal's `shows` (*Decals*).
- **Wrong answers go by sound** (`firstSound`): a new word's all start with another sound,
  whatever the letter (SUN by SHIP, never JET by GIANT). The rhyme room and Shape-Shifter
  have their own.
- **Little words** (`content/phonics/little.ts`): THE, WAS, THEY and 13 more are heard, then
  found written: one of the six move choices ("Quick, find THEY!") and about one side-room
  sentence in three (`LITTLE.sentence`), whose last word is then said and shown. No picture
  asks for one; a hint says it whole again and lights it, never letter by letter; a
  look-alike outside the list (THEN, SAW) is only ever a wrong answer. Found in battle, it
  fires her hero's own super. Recorded apart (`little`).
- **New words first** (`NEW_FIRST`): new words come up more often, words she has seen a lot
  less often; the easy short words may be crowded out. A word she still misses, the short
  look-alikes (MAT CAT BAT MAP CAP) above all, keeps its full weight; a move word read right
  first time three times running counts as read well again (M94, `readWell`).
- **A missed word is due back within 5 episodes** (M93, `due`): an episode has her read at most
  one word for that alone, the one due soonest, never one missed the episode before.
- **A word waits for its picture by itself:** a word whose `pic_<word>` is missing, still the
  painted placeholder, or a stand-in shared with another word is stored
  (`content/art/waiting.ts`, derived from `public/art/`) until `art:pick` promotes its own.
- **An action word is never a picture she picks** (`role: 'action'`: DRIP, BLAST, the move
  and spell words). Every picture pool draws from `THINGS`; `?sentence=` takes only a
  pictured key. Its picture stays where nothing is picked: the cook-off's dish, the
  super's fan (`wordFx`), the recap card (`tests/unit/bank.test.ts`).
- **No letter names in clues, hints or teaching lines**, at any level. One exception: X-RAY,
  live as the only X word, is sounded "ecks" (`x_name`) wherever its first sound is said.
- **A sound played whole stays off the bridge's blends** (M78): a word crosses the
  Stretchy Bridge only when each `whole` sound (now F's "fuh") comes straight before a
  vowel (`wholeFits`): FAN FOX FISH cross, FROG FLAG GIFT ELF do not.
- **A backdrop never paints its room's counter word** (M85): a room's `pictures`
  (`content/house/house.ts`) stay out of the attic's counter there (`notCounter`); a new
  counter room's art lists the bank words it paints. A door sign is no letter shape and no
  bank word's picture (M84: the bakery is 🧁).
- **Sentence frames** (M23, M41, M53, M49, M86): a number word is a key only in a frame
  marked `numbers`, never after A nor in a counter frame. Never fetch keys (`NOT_FETCHED`):
  MOM, DAD (counter frames keep both as a joke), KID, MAN, BOY, GIRL, the parts of a body
  (HAND, NOSE, FOOT, LEG, THUMB: M96), and places and
  stuff: ZOO, POND, CAVE, CASTLE, SHED, SMOKE, SAND, FROST, HUT, TENT, IGLOO, VOLCANO, PLANET,
  TORNADO, RAIN, SNOW, NIGHT, MOON, HOUSE. RAN AWAY FROM THE never draws ZOO.
- **MOM and DAD never go in her bag** (M45, `NO_BAG_COPY`): read and recorded, never
  fired; the warm-up never draws them.
- **Lines are complete sentences, contracted as speech is** (M10, M12, M18, M31: "it's",
  "didn't"): no "Look!" at something not drawn; a reformed villain's line is a whole
  sentence, never the ending's own closing line.
- **Last episode's reads wait** (M37, M77): the Shape-Shifter, Charge, the word machine
  and the bridge prefer words not read the episode before (`LAST_READ`, `unreadFirst`).
- **Shape-Shifter chains** (M29, M36, M39): scored by the places they change (two count as
  three; all three, the vowel too, twice as likely in the draw, `THREE_PLACES_WEIGHT`); a
  read-it link at the vowel or last letter where it can; a chain sharing a link with the last
  six waits (`SHIFTER.recentChains`, `CHAINS_KEPT`).
- **Rhyme room** (M71, M66): a nasal near rhyme (CAT... ANT) is a lean against
  (`nasalNear`), not a rule; BUSH is stored (its U is PUT's).

## Play and pacing

- **Games rotate strictly.** No side room plays a game either side room played last
  episode while another fits; the attic never plays last episode's frame. Quest places
  may repeat (M43, kept).
- **Less waiting, more doing** (over every earlier wait or listening pass kept): shorten the
  time she is idle, and give her more active learning, not just more presses. The story,
  personalities, power names, ending, journey map and VS cards stay.
- **More for her to do:** two things in the warm-up, three words a battle part, two
  sentences a side-room visit.
- **The game stops for her only at a real choice** (reading, picking, building; item 214): a press
  that only moves things along is never waited for, nor a timeout in its place. In a fight
  Charge's words, the counter's word and the ultimate go by themselves, and the recap shows its
  cards, then goes on to the victory scene. What stops: the move pads, the little word, the word to
  throw, a story fight's walk beats and answer pads; at THE END, Dad's 2.
- **The recap** (Matt, 2026-12-24, as before item 207): each card pops in with its picture, its
  word said as it comes, then the next, with no green; before the victory scene.
- **In the sentence game her turn starts by itself** after the helper's pass (Matt, 2026-12-24).
  Getting out of bed and casting Charge's word keep their green and their timeouts.
- **Throwing is reading:** her partner asks for one thing in her bag by name ("Throw the
  FLAG!") and she picks its written word from two or three, other things in the bag first,
  then words she knows; no pictures, a miss told as at a move pad. One choice a volley: the
  rest of that room's things follow. It records as a read, the one exception to asking for a
  word once.
- **No game waits for Dad.** A read nobody judges is recorded as modelled, never as hers.
  Dad lock, choice mode and play again at THE END stay.
- **She can walk while a room talks** (M3); green waits. After 4 s still in a move choice,
  the stick hint (M5, `STICK_HINT_MS`).
- **Charge the Spell** (two words a visit; steps: `docs/episode-rooms.md`): each sound twice, once
  alone and once with her, never a third time, 400 ms between the two (`RUNE_BEATS`; Matt asked for the longer pause); no
  press per rune; her one green, or a short beat, casts it, and at once the word is said and its picture goes to her bag.
- **Charge's words in battle:** each word after its own sounds, "F-L-A-G, FLAG! V-E-T, VET!":
  all its runes in spelling order, then the word as its own beat. 250 ms between sounds
  (`RUNE_SOUND_BEAT_MS`, M83). They fire by themselves, one after the other.
- **Charge's gesture texts stay** for a teaching mode (`text` in `RUNES`), not composed into
  `lines.json`. What a gesture shows (`gestureWords`) is no word she reads after it that episode.
- **Stretchy Bridge:** a miss makes the stones sound on the retry, as her yellow does (level 2);
  both count as help. "These stones are quiet. Read them yourself!" comes once a visit, then the
  usual slide line (M95). The pictures are there from the start at every level; her pick is what counts.
- **The attic's note:** two tasks on one counter sentence: a little word fallen out, then the last
  word, smudged and unsaid till then, which she reads and picks with no second listen.
- **Rhyme room keeps three rounds** (M64), dead time cut; long instructions on round 1 only.
- **Shape-Shifter** (M26, M30, M42, M46): the full instruction the first time each beat
  comes, then "Read it!" / "Make it match!". Fix-it praise "You made it match!" / "You got the
  right letter!", never "by yourself" after help. A stone sounding itself lifts its letter.
  The read praise before a fix-it link stays.
- **Battle opening** (M28, M63): a room's words, the hall's too, are one volley; part 1's villain
  floor starts at 75%, down 12 points per super and the combo, to 45%.
- **A word she read always shows what it does** (the planner for Matt, hunt 14; he may
  reverse it): its status always lands on the villain, in both battles, from a super, a fetched
  thing or the gift, and drops the villain's shield. An ordinary move's is shrugged off half
  the time in battle 1.
- **Power names are said aloud** (`src/battle/calls.ts`, `CALLS`): big moves on both sides in a
  quiet gap, teammates in their own voices; supers always; villains with a roar, cackle or
  growl; small moves a rare grunt. Her reading first: none during a choice or a line.
- **Fight style is the villain's own** (`fight` on his roster entry, `brawl` with none),
  with two exceptions, in order: Evil Smaug drawn freely plays his story fight about half
  his episodes (`STORY_FIGHT`); otherwise chef Dada Jason as ally brings a cook-off 70% of
  the time (`fightNudge`). `?fight=<id>` fixes it.
- **The word machine:** blend and digraph families wait until she reads blends. Later
  modes Matt wants: flip it, and real or silly.
- **Story-fight staging** is generalised only when a second story fight is written.
- **The named-counter boost stays** at 6× (`NAMED_COUNTER_BOOST`).

## Battle layout

- **Move choice** (M1, M6, M7, M8, M17, M65, M75, M76, M54): the caption hides the word
  (USE …!). The team, and a villain still for a second, step off the pads; in a contest
  no sign covers the villain or the held team, and two pads when three cannot keep off
  it (`placeContestPads`; a word with no pad stays in the bag). Her side first
  (`placePads`); behind the villain in a brawl she steps out (`stepOutX`). Pads keep off a
  clash point (`choiceKeepOff`); in a story fight no pad opens within her reach
  (`storyProps` second).
- The camera punch and shake may move the HUD (M47).
- **Flashes start at half strength** (M60, `FLASH_ALPHA`).
- **The Crushing Coil is a snake under the fighters** (M81, `COIL_DEPTH`): a tapered body
  and head round the heroes' feet, never discs over faces.
- **Story fight** (M56, M74): "He missed us! Phew!"; the gold guards topple past her.

## Bedrooms

- **Magic bedrooms are for playing in** (item 215): any room with any ally, the one she has gone
  longest without, never the same twice running; her own stays in the rotation. A showpiece is worth
  many presses and never ends dead; nothing scary, nothing over the talkers' faces or the door for long.
- **Green works while the news is told**, in every bedroom, her own included.
- **Things may swing and tilt there** (vine, lever, carpet, toys); people and followers stay upright.
- **A room's look is Matt's to pick**, as one set (room, bed, door, showpiece); it joins the episodes
  once its set is promoted. The rooms' own toys are the implementer's choice.

## Screens

- **Sentence banner** (M4, M82): two rows at 56 px before one row shrinks (`TWO_ROWS_PX`);
  under two rows or more the pictures stand at the square's height (`bannerRows`).
- **Dialogue box** (M13, M59): the lines that send her walking take a narrow box where it
  covers least, the pictures counted with her. The victory box may cover VICTORY! (M14).
- **Pictures** (M48): standing people and wide pictures fit their own aspect with the
  square's area (`src/art/pictureBox.ts`). TAP is a running faucet (M21); the other
  M21 pictures stay. Art outlives scenes (M22, kept: bounded, no reload needed). A
  network-lost picture is asked again later (M25).
- **Decals** (M58): a decal with no clear spot is not drawn; the hall keeps her start clear.
  A new decal that pictures a word names it in `shows`, and stays out of an episode that asks
  for that word (EGG).
- **Bridge chasm** (M52): its colour leans to the floor, its top edge fades.
- **Voice manifest missing** (M19): captions from `lines.json` (`captionsOnly`).

## Cast

- **Allies are drawn equal per person** (a dad with many forms is one person).
- **Heights** (M32, M35, M73): each outfit's `fill` keeps her one height; Moriarty 1.3;
  `CAST_SCALE_MAX` 1.7 for giants on the victory podium and table.
- **Podium** (M50, M70): the waker cheers left of it, a second dad right (`podiumCheer`,
  `podiumCheerRight`); `phonicsFace` shows Dada Matt only when he is in the episode (M2).
- **Props and art** (M55, M68, M67, M80): Ellie's bubble is `prop_bubble`; the lifter's
  is a medal, Seraphina's a dragon scale, the builder's castle stays; rune K kept; Evil
  Elsa's snowmen are `minion_snow_grump`; MAT, PAN and ROCK (M9), the story props (M33),
  COT and DOT (M79) are Matt's picks. Ellie's sword word stays ZIP; Seraphina's pink
  dragon stays a Dragon Call summon. "Bough to your queen!" stays (M87: captioned BOW).
- **Everyone but the family plays both sides** (`ACTIVE_CAST`), never both in one episode:
  villains turned ally are drawn as their reformed selves (`char_<id>_good`, `face_<id>`);
  allies turned villain each have a fight of their own. EvilRilla's is the car chase, in a black sedan;
  he eats Dada Jason's bumper, never anybody.
- **Meryl** (M91, M92): a rider off her spot (`riderOver`), and an archer's letter row always,
  draw above a contest's props and banners; her captions read KNIGHTS' CAMP.
- **No evil family members:** Julia, Ellie and the dads in every form are never villains, drawn
  or on choice mode's cards (`NEVER_VILLAINS`). Their evil data and art stay for `?villain=`
  and the title's parade.

## Grown-ups and dev

- A `?scene=victory` jump records the victory rotation and counts an episode (M15, kept).
- Page 2's grid lists the action words grey until met; page 1's first sounds have one VOWEL
  row (M69). Two tabs: a `storage` listener (M72).
- **A stale tab switches to the save file:** refused as older than the file (409), it takes the
  file at once (`src/state/mirror.ts`), its own copy kept aside.
- **Blue at the title opens choice mode** (M90, kept): a mashed pad lands in the picks; red
  takes her back.
- A drifting stick: Matt unplugs the controller (M20); a stalled page is only watched (M44).

## Kept as they are

- Disk: what is never cleared is in `docs/storage.md` (*Disk*, "Not to clear").
- The `say` fields identical to their `text` (`content/voice/script.ts`) are redundant; they
  go with the next voice build (removing one re-synthesises its line).
- **The battle hosts' scene stays `stage`** (`BattleWorld.stage`): `scene` would clash
  with Phaser.Scene's own.
