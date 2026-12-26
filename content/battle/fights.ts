/**
 * Fight styles (item 031): not every showdown is a brawl. Each villain has
 * one (`fight` on the roster entry; absent is `brawl`), and an ally can make
 * another likelier (`fightNudge`: chef Dada Jason makes a cook-off likely).
 * src/episode/plans.ts draws it once per episode (a villain's `storyFight`
 * first, then src/rules/fights.ts); `?fight=<id>` fixes it.
 *
 * Every style keeps the episode's shape, so nothing about reading changes:
 * part 1 ends with the villain's ultimate winning the round and the heroes
 * retreating; in part 2 the counter turns it and the heroes win; the move
 * choices still fire supercharged moves, and the bars are cosmetic and
 * steered. A style is staged by its `kind`'s code in src/battle/stages/
 * (its camera, particles, bars and win and lose beats); this file is the
 * data: what it is called, what is said and shown, and where it happens.
 *
 * Lines are said by the narrator (composed per narrator as
 * `nar_<narrator>_fight_<id>_<beat>`).
 * New arenas are ARENAS keys in roster/arenas.ts (art `arena_<key>`).
 */

import { fightKey, type SpokenLine } from '../voice/ids.js';

/** `story` (item 107): a turn-based story fight, its beats a script in content/battle/stories/. */
export type FightKind = 'brawl' | 'race' | 'tug' | 'clash' | 'cookoff' | 'story' | 'forts' | 'flip' | 'mirror';

/** A prop a style draws (art `prop_fight_<id>`). */
export interface FightProp {
  id: string;
  look: string;
  glyph: string;
  w: number;
  h: number;
}

export interface FightSpec {
  id: string;
  kind: FightKind;
  /** For the grown-ups page and the docs. */
  name: string;
  /** Its card in the escape menu (item 225): a picture and a short name. */
  card: { /** An emoji of 2019 or older: Windows 10 draws no newer one. */ glyph: string; name: string };
  /** The ARENAS key it happens in, instead of the villain's own arena. */
  arena?: string;
  /** The big banner as each part starts: "READY, SET, GO!", then "ROUND TWO!" */
  banner: [string, string];
  /** Floated over the floored heroes at the end of part 1. */
  tooStrong: string;
  /** The banner on the last hit of part 2. */
  win: string;
  /** Narrator lines; absent beats use the brawl's own (battle_start, battle2_start, retreat_1, finish). */
  lines: Partial<Record<FightBeat, SpokenLine>>;
  props?: FightProp[];
  /**
   * A race's scenery sweeping past (item 115): the treasure cave (absent), space, or the desert (item 199: carpets
   * for clouds). `city` (item 208) is a chase, not a race side by side, with a staging of its own (stages/chase.ts).
   */
  scenery?: 'cave' | 'space' | 'desert' | 'city';
  /** What a tug's two sides pull on (item 199): a rope over the sea (absent), or a flock of little dragons they call over. */
  pull?: 'rope' | 'dragons';
  /** What a flip fight's row is made of (item 199): archery targets, or the factory's lamps. */
  row?: 'targets' | 'lamps';
  /** A story fight's script (content/battle/stories/ id). */
  story?: string;
  /** The villain the style is written for: `?fight=<id>` forces him (a story fight). Never drawn at random unless it is a villain's own `fight` or `storyFight` (item 126). */
  villain?: string;
}

export type FightBeat = 'start' | 'start2' | 'retreat' | 'finish';
export const FIGHT_BEATS: FightBeat[] = ['start', 'start2', 'retreat', 'finish'];

/** The brawl's own lines for each beat (script.ts NARRATOR_LINES keys). */
const BRAWL_LINE: Record<FightBeat, string> = { start: 'battle_start', start2: 'battle2_start', retreat: 'retreat_1', finish: 'finish' };

/** Props more than one style draws: one art each (content/art/assets.ts keeps one per id), so one spec each. */
const FINISH_FLAG: FightProp = { id: 'finish_flag', look: 'a big chequered black-and-white finish-line banner on two tall golden poles, with little gold coins and jewels on the tops of the poles', glyph: '🏁', w: 300, h: 420 };
const TROPHY: FightProp = { id: 'trophy', look: 'a huge shiny golden trophy cup with two big handles, a red jewel on the front and sparkles', glyph: '🏆', w: 200, h: 220 };

export const FIGHTS: FightSpec[] = [
  {
    id: 'brawl',
    kind: 'brawl',
    name: 'Free-for-all',
    card: { glyph: '🥊', name: 'Free-for-all' },
    banner: ['FIGHT!', 'ROUND TWO!'],
    tooStrong: 'WHOA! TOO STRONG!',
    win: 'VICTORY!',
    lines: {},
  },
  {
    id: 'sky_race',
    kind: 'race',
    name: 'Sky race through the treasure cave',
    card: { glyph: '🐲', name: 'Sky race' },
    arena: 'sky_race',
    banner: ['READY, SET, GO!', 'RACE TWO!'],
    tooStrong: 'WHOA! TOO FAST!',
    win: 'WINNERS!',
    lines: {
      start: { text: "It's a race! Ready, set, go!", say: "It's a race, ready, set, go!" },
      start2: { text: "It's the rematch! Let's fly faster this time!", say: "It's the rematch, let's fly faster this time!" },
      retreat: { text: "They're too fast for us! Let's go home and practice!", say: "They're too fast for us, let's go home and practice!" },
      finish: { text: "There's the finish line! Let's all zoom together!", say: "There's the finish line, let's all zoom together!" },
    },
    props: [
      FINISH_FLAG,
      TROPHY,
    ],
  },
  {
    id: 'sea_tug',
    kind: 'tug',
    name: 'Rope pull against the coils (a tug-of-war)',
    card: { glyph: '💪', name: 'Rope pull' },
    banner: ['ROPE PULL!', 'PULL AGAIN!'],
    tooStrong: 'WHOA! TOO STRONG!',
    win: 'WE PULLED IT!',
    lines: {
      start: { text: "It's a rope pull! Hold the rope and pull!", say: "It's a rope pull, hold the rope and pull!" },
      start2: { text: "Let's pull again! We're stronger now!", say: "Let's pull again, we're stronger now!" },
      retreat: { text: "They're too strong for us! Let's go home and get stronger!", say: "They're too strong for us, let's go home and get stronger!" },
      finish: { text: "Now let's all pull together!" },
    },
  },
  {
    id: 'spell_clash',
    kind: 'clash',
    name: 'Spell-beam clash',
    card: { glyph: '🔮', name: 'Spell clash' },
    arena: 'spell_tower',
    banner: ['SPELL CLASH!', 'CLASH TWO!'],
    tooStrong: 'WHOA! TOO STRONG!',
    win: 'SPELL BROKEN!',
    lines: {
      start: { text: "It's magic against magic! Let's push the beam!", say: "It's magic against magic, let's push the beam!" },
      start2: { text: "Our magic is stronger now! Let's push!", say: "Our magic is stronger now, let's push!" },
      retreat: { text: "That spell is too strong for us! Let's go home and get ready!", say: "That spell is too strong for us, let's go home and get ready!" },
      finish: { text: "Let's push with all our magic together!" },
    },
  },
  {
    // Item 115: Evil Elsa's. Her frost beam against everybody's warm magic, in her ice palace.
    id: 'frost_clash',
    kind: 'clash',
    name: 'Frost-beam clash in the ice palace',
    card: { glyph: '❄️', name: 'Frost clash' },
    arena: 'ice',
    banner: ['FROST CLASH!', 'CLASH TWO!'],
    tooStrong: 'WHOA! TOO COLD!',
    win: 'ALL WARMED UP!',
    lines: {
      start: { text: "It's frosty magic against warm magic! Let's push the beam!", say: "It's frosty magic against warm magic, let's push the beam!" },
      start2: { text: "Our magic is warmer now! Let's push!", say: "Our magic is warmer now, let's push!" },
      retreat: { text: "That frost is too strong for us! Let's go home and warm up!", say: "That frost is too strong for us, let's go home and warm up!" },
      finish: { text: "Let's push with all our warm magic together!" },
    },
  },
  {
    // Item 115: Evil Ozymandias's. A race through the stars from his iceberg launch pad:
    // the sky race's staging with `scenery: 'space'` (stars, comets and ice floes, not the cave).
    id: 'space_race',
    kind: 'race',
    name: 'Space race from the iceberg launch pad',
    card: { glyph: '🚀', name: 'Space race' },
    arena: 'iceberg',
    scenery: 'space',
    banner: ['READY, SET, LAUNCH!', 'RACE TWO!'],
    tooStrong: 'WHOA! TOO FAST!',
    win: 'WINNERS!',
    lines: {
      start: { text: "It's a space race! Ready, set, launch!", say: "It's a space race, ready, set, launch!" },
      start2: { text: "It's the rematch! Let's fly faster through the stars!", say: "It's the rematch, let's fly faster through the stars!" },
      retreat: { text: "They're too fast for us! Let's go home and practice!", say: "They're too fast for us, let's go home and practice!" },
      finish: { text: "There's the finish line! Let's all zoom together!", say: "There's the finish line, let's all zoom together!" },
    },
    props: [
      FINISH_FLAG,
      TROPHY,
    ],
  },
  {
    // Item 115: Evil Moriarty's. The brawl's staging (clones, card traps and vanishing tricks
    // need the whole floor), with its own banners and lines, in his own foggy fairground.
    id: 'magic_show',
    kind: 'brawl',
    name: 'Magic show at the foggy fairground',
    card: { glyph: '🎩', name: 'Magic show' },
    banner: ['SHOWTIME!', 'ACT TWO!'],
    tooStrong: 'WHOA! TOO TRICKY!',
    win: 'TRICKS SOLVED!',
    lines: {
      start: { text: "It's a magic show! Watch out for tricks!", say: "It's a magic show, watch out for tricks!" },
      start2: { text: "Now we know the tricks! Let's show some magic of our own!", say: "Now we know the tricks, let's show some magic of our own!" },
      retreat: { text: "Those tricks are too tricky for us! Let's go home and get ready!", say: "Those tricks are too tricky for us, let's go home and get ready!" },
      finish: { text: "Let's do the grand finale, all together!" },
    },
  },
  {
    // Item 195: Evil Kronos's. A free-for-all in his clock tower (the brawl's staging), so the giant has room to loom.
    id: 'titan_showdown',
    kind: 'brawl',
    name: 'Titan showdown in the clock tower',
    card: { glyph: '🕰️', name: 'Titan showdown' },
    arena: 'clocktower',
    banner: ['TITAN SHOWDOWN!', 'SHOWDOWN TWO!'],
    tooStrong: 'WHOA! TIME STOOD STILL!',
    win: 'TIME IS FREE!',
    lines: {
      start: { text: "It's a titan showdown! Watch out for frozen time!", say: "It's a titan showdown, watch out for frozen time!" },
      start2: { text: "We're ready for the time tricks now! Let's go!", say: "We're ready for the time tricks now, let's go!" },
      retreat: { text: "Time is standing still for us! Let's go home and get ready!", say: "Time is standing still for us, let's go home and get ready!" },
      finish: { text: "Let's push time forward, all together!" },
    },
  },
  {
    // Item 199: Evil Jasmine's. The sky race's staging with `scenery: 'desert'`: everybody who does not
    // fly rides a carpet, through a sandstorm over the dunes.
    id: 'carpet_race',
    kind: 'race',
    name: 'Flying-carpet race through a sandstorm',
    card: { glyph: '🏜️', name: 'Carpet race' },
    arena: 'dune_race',
    scenery: 'desert',
    banner: ['CARPET RACE!', 'RACE TWO!'],
    tooStrong: 'WHOA! TOO WINDY!',
    win: 'WINNERS!',
    lines: {
      start: { text: "It's a flying carpet race! Hold on tight!", say: "It's a flying carpet race, hold on tight!" },
      start2: { text: "It's the rematch! Let's fly faster than the storm!", say: "It's the rematch, let's fly faster than the storm!" },
      retreat: { text: "That storm is too fast for us! Let's go home and practice!", say: "That storm is too fast for us, let's go home and practice!" },
      finish: { text: "There's the finish line! Let's all zoom together!", say: "There's the finish line, let's all zoom together!" },
    },
    props: [
      FINISH_FLAG,
      TROPHY,
      { id: 'carpet', look: 'one empty magic flying carpet seen exactly from the side, long, thin and nearly flat with a gentle wave along it, deep red with a golden zigzag border and golden tassels at both short ends, nobody and nothing on it', glyph: '🟥', w: 300, h: 80 },
      { id: 'dune_arch', look: 'a big natural sandstone arch standing in a desert, warm orange stone in layers, a little pile of golden sand at each foot, the hole under the arch wide open', glyph: '🪨', w: 340, h: 300 },
      { id: 'dune_column', look: 'one tall old broken sandstone column standing half buried in a heap of golden sand, simple carved stripes, a torn purple cloth streaming from its top to the right in a strong wind', glyph: '🏛️', w: 180, h: 320 },
    ],
  },
  {
    // Item 199: Evil Seraphina's. The rope pull's staging with `pull: 'dragons'`: a flock of little
    // dragons hovers in the middle, each side calls them over, and where they hover is the meter.
    id: 'dragon_tug',
    kind: 'tug',
    name: 'Calling the little dragons over',
    card: { glyph: '🐉', name: 'Little dragons' },
    pull: 'dragons',
    banner: ['CALL THE DRAGONS!', 'CALL THEM AGAIN!'],
    tooStrong: 'WHOA! THEY FLEW AWAY!',
    win: 'DRAGON FRIENDS!',
    lines: {
      start: { text: "Whose side will the little dragons choose? Let's call them over!", say: "Whose side will the little dragons choose, let's call them over!" },
      start2: { text: "The little dragons are back! Let's call them even louder!", say: "The little dragons are back, let's call them even louder!" },
      retreat: { text: "The little dragons flew away from us! Let's go home and get ready!", say: "The little dragons flew away from us, let's go home and get ready!" },
      finish: { text: "They want to be our friends! Let's all call them together!", say: "They want to be our friends, let's all call them together!" },
    },
    props: [
      { id: 'dragonlet_gold', look: 'one tiny cute baby dragon hovering in the air, seen from the side and facing right, round tummy, big happy eyes, two little wings spread wide and up, a short curled tail, sunny golden-yellow all over with orange wings, no fire', glyph: '🐲', w: 170, h: 150 },
      { id: 'dragonlet_blue', look: 'one tiny cute baby dragon hovering in the air, seen from the side and facing right, round tummy, big curious eyes, two little wings spread wide and up, a short curled tail, bright sky-blue all over with white wings, no fire', glyph: '🐲', w: 170, h: 150 },
      { id: 'dragonlet_violet', look: 'one tiny cute baby dragon hovering in the air, seen from the side and facing right, round tummy, big sleepy smiling eyes, two little wings spread wide and up, a short curled tail, bright violet-purple all over with pink wings, no fire', glyph: '🐲', w: 170, h: 150 },
    ],
  },
  {
    // Item 199: Evil Anna's. Both sides behind snow forts, trading snowballs, in a sunny snow village:
    // play in the snow, not Evil Elsa's magic beam in the ice palace.
    id: 'snowball_fight',
    kind: 'forts',
    name: 'Snowball fight between two forts',
    card: { glyph: '⛄', name: 'Snowball fight' },
    arena: 'snow_village',
    banner: ['SNOWBALL FIGHT!', 'MORE SNOWBALLS!'],
    tooStrong: 'WHOA! SO MUCH SNOW!',
    win: 'THE FORT FELL DOWN!',
    lines: {
      start: { text: "It's a snowball fight! Get behind the fort!", say: "It's a snowball fight, get behind the fort!" },
      start2: { text: "Our fort is even stronger now! Let's throw more snowballs!", say: "Our fort is even stronger now, let's throw more snowballs!" },
      retreat: { text: "That's too much snow for us! Let's go home and warm up!", say: "That's too much snow for us, let's go home and warm up!" },
      finish: { text: "Let's throw one enormous snowball, all together!" },
    },
    props: [
      { id: 'snow_fort', look: "a child's snow fort wall seen from the front: a low, wide, chunky wall of rounded white snow blocks with a notched top like a little castle, a cosy red knitted scarf draped along it and two little orange paper pennants on sticks, warm sunny light", glyph: '🏰', w: 320, h: 190 },
      { id: 'ice_fort', look: 'a grumpy snow fort wall seen from the front: a low, wide, chunky wall of pale-blue snow blocks with a jagged pointy notched top, big icicles along it and a dark navy pennant on a stick, a silly cross face made of pebbles on the middle block: two round pebble eyes under slanted angry eyebrows and a wobbly frown, never X-shaped eyes', glyph: '🏰', w: 320, h: 190 },
      { id: 'ice_fort_cracked', look: 'the same grumpy snow fort wall seen from the front, badly battered: a low, wide wall of pale-blue snow blocks with big dark-blue cracks all over, two blocks missing from its jagged top, broken icicles, a bent navy pennant, and a silly worried face made of pebbles on the middle block', glyph: '🏰', w: 320, h: 190 },
      { id: 'snow_heap', look: 'a wide low heap of tumbled broken snow blocks and loose powdery snow, a knocked-down snow fort, a little stick poking out, soft and funny', glyph: '⛄', w: 320, h: 130 },
      { id: 'snowball', look: 'one round packed white snowball with soft blue shading and a few finger dents, a few loose flakes round it', glyph: '⚪', w: 110, h: 110 },
    ],
  },
  {
    // Item 199: Evil Meryl's. A row of targets that turn over to whoever hits them (`kind: 'flip'`).
    id: 'archery_contest',
    kind: 'flip',
    name: 'Archery contest: the most targets wins',
    card: { glyph: '🏹', name: 'Archery contest' },
    arena: 'archery_field',
    row: 'targets',
    banner: ['ARCHERY CONTEST!', 'CONTEST TWO!'],
    tooStrong: 'WHOA! SOOT EVERYWHERE!',
    win: 'WE GOT THEM ALL!',
    lines: {
      start: { text: "It's an archery contest! The most targets wins!", say: "It's an archery contest, the most targets wins!" },
      start2: { text: "It's round two! Let's get even more targets!", say: "It's round two, let's get even more targets!" },
      retreat: { text: "They got all the targets! Let's go home and practice!", say: "They got all the targets, let's go home and practice!" },
      finish: { text: "Let's get every single target, all together!" },
    },
    props: [
      { id: 'target_plain', look: 'one round archery target seen exactly from the front on a small three-legged wooden stand, a thick straw disc painted with red and white rings', glyph: '🎯', w: 150, h: 190 },
      { id: 'target_gold', look: 'one round archery target seen exactly from the front on a small three-legged wooden stand, a thick disc painted shiny gold with cream rings and a big smiling golden star in the very middle, bright and happy', glyph: '⭐', w: 150, h: 190 },
      { id: 'target_soot', look: 'one round archery target seen exactly from the front on a small three-legged wooden stand, a thick disc blackened all over with charcoal soot, dark purple and black rings, two small grey smoke puffs and one black arrow stuck in the very middle', glyph: '⚫', w: 150, h: 190 },
      { id: 'arrow_sparkle', look: 'one single arrow lying exactly horizontal and pointing right, a glowing golden star-shaped tip, a white shaft, pink and turquoise feathers at the left end, no bow', glyph: '➡️', w: 130, h: 40 },
      { id: 'arrow_soot', look: 'one single arrow lying exactly horizontal and pointing left, a smouldering dark red tip, a sooty black shaft, ragged dark purple feathers at the right end, no bow', glyph: '⬅️', w: 130, h: 40 },
      TROPHY,
    ],
  },
  {
    // Item 199: Evil Scar's. The archery contest's flipping row, made of the factory's hanging lamps
    // (`row: 'lamps'`): he has switched them off, and her side's hits switch them back on.
    id: 'lights_out',
    kind: 'flip',
    name: "Lights out in the robot factory",
    card: { glyph: '💡', name: 'Lights out' },
    row: 'lamps',
    banner: ['LIGHTS OUT!', 'LIGHTS ON AGAIN!'],
    tooStrong: 'WHOA! LIGHTS OUT AGAIN!',
    win: 'ALL LIT UP!',
    lines: {
      start: { text: "Somebody switched off all the lights! Let's turn them back on!", say: "Somebody switched off all the lights, let's turn them back on!" },
      start2: { text: "It's round two! Let's make the whole place glow!", say: "It's round two, let's make the whole place glow!" },
      retreat: { text: "The lights went out again! Let's go home and get ready!", say: "The lights went out again, let's go home and get ready!" },
      finish: { text: "Let's turn on every single light, all together!" },
    },
    props: [
      { id: 'factory_lamp', look: 'one big round-shaded industrial ceiling light hanging down from a short chain at the top, seen from the front: a chunky teal-blue metal dome shade with rivets and a big round warm yellow glass bulb glowing under it, no light rays, no beam, nothing below it', glyph: '💡', w: 150, h: 170 },
    ],
  },
  {
    // Item 208: EvilRilla's. He is hungry for Dada Jason's car (his real one, a black sedan: item 209), so her side drives it through the city, to the
    // left, with the giant robot stomping after them on the right and grabbing at it (stages/chase.ts).
    id: 'car_chase',
    kind: 'race',
    name: "Car chase: the hungry robot is after Dada Jason's car",
    card: { glyph: '🚗', name: 'Car chase' },
    arena: 'city_street',
    scenery: 'city',
    banner: ['CAR CHASE!', 'CHASE TWO!'],
    tooStrong: 'WHOA! TOO HUNGRY!',
    win: 'WE GOT AWAY!',
    lines: {
      start: { text: "It's a car chase! Let's go, that robot is hungry!", say: "It's a car chase, let's go, that robot is hungry!" },
      start2: { text: "Here comes the hungry robot again! Let's drive even faster!", say: "Here comes the hungry robot again, let's drive even faster!" },
      retreat: { text: "Oh dear, the bumper was a snack! Let's drive home and fix it!", say: "Oh dear, the bumper was a snack, let's drive home and fix it!" },
      finish: { text: "I can see a traffic light! Let's zoom through before it changes!", say: "I can see a traffic light, let's zoom through before it changes!" },
    },
    props: [
      { id: 'chase_car', look: "Dada Jason's glossy black family sedan with its roof folded all the way down, long and low, seen exactly side-on and driving to the LEFT (the bonnet and round yellow headlight at the left end, the boot at the right end), friendly, big bold white and pale-blue shine shapes on the black paint, a bright chrome strip along high doors, chrome round the windscreen, the wheel arches and the bottom edge, the tops of two rows of cherry-red seats showing over the doors, a low windscreen at the front, big round black tyres with silver hubcaps, and one thick shiny silver bumper sticking out at the far right end. No blue paint. Completely empty: nobody in it, no driver", glyph: '🚗', w: 400, h: 180 },
      { id: 'grab_hand', look: 'one giant toy robot gorilla hand reaching out to the LEFT, seen from the side: a chunky open grabber with four thick silver fingers and a thumb spread wide, a red armoured wrist with rivets, cut off flat at the right end of the wrist, comical, no arm, no body', glyph: '🦾', w: 170, h: 150 },
      { id: 'car_plaster', look: 'one big sticking plaster, a beige bandage strip with rounded ends and a pale pad in the middle with small dots, lying exactly horizontal, seen flat from the front', glyph: '🩹', w: 90, h: 40 },
      { id: 'traffic_light', look: 'one tall chunky cartoon traffic light on a thick dark pole with a round foot, seen exactly from the front: a rounded dark-blue box with three big round lamps one above the other, all three lamps switched off and dark grey, no glow', glyph: '🚦', w: 150, h: 380 },
      { id: 'traffic_cone', look: 'one plain orange plastic traffic cone with two white stripes and a square orange foot, seen from the front, an ordinary object: no face, no eyes, no mouth', glyph: '🔶', w: 90, h: 100 },
      { id: 'city_flats', look: 'one tall narrow cartoon apartment house seen exactly from the front, flat on, warm red brick with three rows of round-topped yellow-lit windows, little flower boxes of pink flowers, a purple front door with two steps, a flat bottom edge', glyph: '🏢', w: 260, h: 340 },
      { id: 'city_bakery', look: 'one little cartoon corner shop seen exactly from the front, flat on, cream walls, a big shop window full of cakes, a pink-and-white striped awning, a round blank pink sign with a cupcake shape on the roof, a flat bottom edge, no letters', glyph: '🏪', w: 300, h: 260 },
      { id: 'city_toyshop', look: 'one cheerful cartoon toy shop seen exactly from the front, flat on, bright yellow walls, two shop windows with a teddy and a ball in them, a blue-and-white striped awning, a big red toy balloon on the roof, a flat bottom edge, no letters', glyph: '🏬', w: 300, h: 280 },
      { id: 'street_lamp', look: 'one old-fashioned curly black street lamp post with a round warm yellow glass lantern on top and a hanging basket of pink flowers, seen from the front', glyph: '💡', w: 90, h: 280 },
      { id: 'city_tree', look: 'one round fluffy cherry tree in full pink blossom on a short brown trunk in a square wooden planter box, no green leaves', glyph: '🌸', w: 200, h: 250 },
    ],
  },
  {
    // Item 219: Evil Julia's. Julia against her own reflection (stages/mirror.ts): she copies every move, and
    // at each volley twirls through a magic mirror and comes out in her next costume, with its own move.
    id: 'mirror_match',
    kind: 'mirror',
    villain: 'julia',
    name: 'Mirror match: Julia against her own reflection',
    card: { glyph: '👯', name: 'Mirror match' },
    arena: 'mirror_hall',
    banner: ['MIRROR, MIRROR!', 'MIRROR TWO!'],
    tooStrong: 'WHOA! TOO MANY COPYCATS!',
    win: 'MIRROR FRIENDS!',
    lines: {
      start: { text: "She came out of the mirror, and she copies everything! Let's show her our best moves!", say: "She came out of the mirror, and she copies everything, let's show her our best moves!" },
      start2: { text: "The copycat is back! Let's do something she can't copy!", say: "The copycat is back, let's do something she can't copy!" },
      retreat: { text: "That's too many copycats for us! Let's go home and get ready!", say: "That's too many copycats for us, let's go home and get ready!" },
      finish: { text: "She can't copy all of us! Let's shine together!", say: "She can't copy all of us, let's shine together!" },
    },
    props: [
      { id: 'magic_mirror', look: 'one very tall magic standing mirror seen exactly from the front: a tall arched frame of ornate shiny gold with curly swirls and a big violet star jewel at the very top, on two short curly golden feet, the glass one large plain flat arch of smooth pale lilac-blue with two simple white diagonal shine stripes, completely empty, no reflection', glyph: '🪞', w: 180, h: 340 },
      { id: 'shadow_up', look: 'one small silly living shadow creature standing up straight at attention: a soft rounded gumdrop blob with two stubby arms, solid very dark violet with a lighter violet rim, two big round shiny white eyes, a goofy eager little smile and a tiny pointed shadow crown, cute and funny', glyph: '👤', w: 110, h: 130 },
      { id: 'shadow_bow', look: 'one small silly living shadow creature seen from the side, facing right and taking a very deep polite bow: a soft rounded gumdrop blob bent far forward, one stubby arm across its tummy, solid very dark violet with a lighter violet rim, two big round shiny white eyes, a goofy eager little smile and a tiny pointed shadow crown, cute and funny', glyph: '👤', w: 130, h: 110 },
      { id: 'toy_robot', look: 'one little tin wind-up toy robot marching to the left, seen from the side, one square foot lifted: a boxy black and dark-grey body with bright red trim, a square head with two round red light-bulb eyes, a grumpy-silly face, a red bobble antenna and a big golden wind-up key in its back', glyph: '🤖', w: 120, h: 130 },
      { id: 'raven_feather', look: 'one single big raven feather lying diagonally from the bottom left to the top right: glossy black with a bright turquoise tip and a pale quill', glyph: '🪶', w: 90, h: 90 },
      { id: 'night_star', look: 'one fat five-pointed star with rounded points, shiny silver-white with a midnight-blue border and a tiny sleepy cheeky smiling face, alone, no trail', glyph: '⭐', w: 90, h: 90 },
    ],
  },
  {
    id: 'cook_off',
    kind: 'cookoff',
    name: 'Cook-off',
    card: { glyph: '🍳', name: 'Cook-off' },
    arena: 'cook_show',
    banner: ['COOK-OFF!', 'COOK-OFF TWO!'],
    tooStrong: 'WHOA! A PERFECT SCORE!',
    win: 'BEST DISH EVER!',
    lines: {
      start: { text: "It's a cook-off! The yummiest dish wins!", say: "It's a cook-off, the yummiest dish wins!" },
      start2: { text: "It's round two, and now we know the recipe!" },
      retreat: { text: "Their dish was too yummy! Let's go home and practice!", say: "Their dish was too yummy, let's go home and practice!" },
      finish: { text: "Let's add the topping, all together now!" },
    },
    props: [
      { id: 'cook_station', look: 'a chunky cartoon cooking station: a little red stove with a big shiny pot on top, a wooden counter with a chopping board, a whisk and a rolling pin, seen from the front', glyph: '🍳', w: 300, h: 260 },
      TROPHY,
    ],
  },
  {
    // Item 107: `?fight=smaug_story` forces Evil Smaug. Item 126: about half the episodes he is drawn as the villain (`storyFight` on him).
    id: 'smaug_story',
    kind: 'story',
    name: 'Story fight against Evil Smaug (turn-based)',
    card: { glyph: '📖', name: 'Story fight' },
    story: 'smaug',
    villain: 'smaug',
    banner: ['STORY FIGHT!', 'PART TWO!'],
    tooStrong: 'WHOA! TOO STRONG!',
    win: 'VICTORY!',
    lines: {},
    props: [
      { id: 'stone', look: 'a big round grey boulder with a flat front, big enough for a small child to hide behind, a few gold coins at its foot', glyph: '🌑', w: 220, h: 200 },
      { id: 'ledge', look: 'a rocky cave ledge seen from the front: a flat stone shelf on a short rocky pillar, wide enough for a child to stand on top', glyph: '⛰️', w: 240, h: 230 },
      { id: 'hoard', look: "a big glittering heap of gold coins, goblets and jewels, a dragon's treasure pile", glyph: '👑', w: 300, h: 190 },
    ],
  },
];

export const FIGHT_BY_ID: Record<string, FightSpec> = Object.fromEntries(FIGHTS.map((f) => [f.id, f]));

/** The narrator line key for a style's beat: its own, else the brawl's. */
export function fightLineKey(fight: FightSpec, beat: FightBeat): string {
  return fight.lines[beat] ? fightKey(fight.id, beat) : BRAWL_LINE[beat];
}

/** Art id of a style's prop. */
export const fightPropArt = (id: string) => `prop_fight_${id}`;
