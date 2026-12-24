/**
 * Her bedrooms: the room every episode opens in, one drawn per episode
 * (src/rules/bedrooms.ts), never the same twice running.
 *
 * `julia` is her own room, nine toys. Every other room is a magic one (item
 * 215): its own bed and door, one big showpiece (`show`, the code in
 * src/world/showpieces/), six of the nine toys and three of its own. They share
 * one layout, so a new room is one `magic({...})` entry here plus its pictures
 * (the recipe: docs/content.md, *Add a bedroom*). A room joins the draw once
 * `npm run art:bedroom` has promoted its set (`BEDROOM_LOOKS`, generated);
 * until then `?scene=bedroom&bedroom=<id>` opens it.
 *
 * Nothing here is read by her: a bedroom is for playing in.
 */

/** What a toy does on green (src/world/toys.ts). The first six are shared; the rest belong to one toy each. */
export type Reaction =
  | 'wiggle' | 'pop' | 'alive' | 'bounce' | 'glow' | 'squeak'
  | 'waddle' | 'chime' | 'snowshot'
  | 'sparks' | 'visions' | 'pages'
  | 'pull' | 'crank' | 'spring'
  | 'coins' | 'flame' | 'tune'
  | 'swoop' | 'punch' | 'beam'
  | 'parrot' | 'bongos' | 'yawn'
  | 'gallop' | 'charm' | 'puff'
  | 'cuckoo' | 'sand' | 'spin';
export type ReactionSound = 'boing' | 'zap' | 'summon' | 'pew' | 'oink' | 'shout' | 'poof' | 'key' | 'whoosh';

export interface BedroomObject {
  id: string;
  /** Placeholder emoji. */
  glyph: string;
  /** Art brief. */
  look: string;
  x: number;
  y: number;
  /** Display box. */
  w: number;
  h: number;
  /** What pressing green next to it does. No reading in the bedroom. */
  reaction: Reaction;
  /** The sound it opens with; a toy of a magic room's own makes its own sounds. */
  sound?: ReactionSound;
}

/** The big thing a magic room is about: one file each in src/world/showpieces/. */
export type ShowKind = 'snow_globe' | 'cauldron' | 'robot' | 'egg' | 'jetpack' | 'vine' | 'carpet' | 'clock';

/** One picture of a room's set, `bedset_<room>_<piece>`: its display box and placeholder. */
export interface SetPiece {
  w: number;
  h: number;
  glyph: string;
}

/** What every magic room's set holds, besides its showpiece's own pieces. */
export const BED_AND_DOOR: Record<'bed' | 'door', SetPiece> = {
  bed: { w: 310, h: 215, glyph: '🛏️' },
  door: { w: 150, h: 212, glyph: '🚪' },
};

/** The pictures each showpiece is made of. */
export const SHOW_PIECES: Record<ShowKind, Record<string, SetPiece>> = {
  snow_globe: { globe: { w: 230, h: 280, glyph: '🔮' }, snowman: { w: 130, h: 180, glyph: '⛄' } },
  cauldron: { cauldron: { w: 260, h: 240, glyph: '🍲' }, frog: { w: 96, h: 90, glyph: '🐸' }, cupcake: { w: 84, h: 100, glyph: '🧁' } },
  robot: { platform: { w: 290, h: 120, glyph: '🔘' }, robot: { w: 200, h: 230, glyph: '🤖' } },
  egg: { egg: { w: 240, h: 270, glyph: '🥚' }, dragon: { w: 130, h: 140, glyph: '🐲' } },
  jetpack: { stand: { w: 210, h: 150, glyph: '🛞' }, jetpack: { w: 110, h: 120, glyph: '🚀' } },
  vine: { vine: { w: 130, h: 460, glyph: '🌿' }, monkey_a: { w: 120, h: 125, glyph: '🐒' }, monkey_b: { w: 120, h: 125, glyph: '🐵' }, banana: { w: 50, h: 50, glyph: '🍌' } },
  carpet: { carpet: { w: 290, h: 120, glyph: '🧞' }, lamp: { w: 130, h: 110, glyph: '🪔' }, genie: { w: 230, h: 250, glyph: '🧞' } },
  clock: { clock: { w: 210, h: 350, glyph: '🕰️' }, lever: { w: 46, h: 150, glyph: '📍' } },
};

export interface BedroomShow {
  kind: ShowKind;
  /** Where the showpiece stands: against the back wall, so everybody draws over it. */
  x: number;
  y: number;
  /** The room's own colours, for its sparks, trails and bursts. */
  colors: number[];
  /** Art briefs of the set: the bed, the door and each of the showpiece's pieces. */
  set: Record<string, string>;
}

export interface BedroomSpec {
  id: string;
  /** What the picker calls it. */
  name?: string;
  look: string;
  palette: [number, number];
  /** Where she wakes up (the bed is drawn there). */
  bed: { x: number; y: number };
  /** The way out to the hub; sparkles if she has not found it after a while. */
  door: { x: number; y: number };
  /** Where the waking dad stands to give the news. */
  waker: { x: number; y: number };
  objects: BedroomObject[];
  /** A magic room's showpiece; her own room has none. */
  show?: BedroomShow;
}

/** The nine toys every room has some of, where her own room keeps them. */
const TOYS = {
  teddy: { id: 'teddy', glyph: '🧸', look: 'a floppy teddy bear', x: 420, y: 450, w: 90, h: 90, reaction: 'alive', sound: 'boing' },
  drum: { id: 'drum', glyph: '🥁', look: 'a toy drum with sticks', x: 560, y: 600, w: 90, h: 90, reaction: 'bounce', sound: 'shout' },
  rocket: { id: 'rocket', glyph: '🚀', look: 'a toy rocket on a launch pad', x: 700, y: 440, w: 90, h: 110, reaction: 'pop', sound: 'whoosh' },
  lamp: { id: 'lamp', glyph: '💡', look: 'a night-light shaped like a bulb', x: 330, y: 650, w: 70, h: 80, reaction: 'glow', sound: 'zap' },
  duck: { id: 'duck', glyph: '🦆', look: 'a rubber duck', x: 840, y: 620, w: 70, h: 70, reaction: 'squeak', sound: 'oink' },
  robot: { id: 'robot', glyph: '🤖', look: 'a wind-up toy robot', x: 770, y: 540, w: 90, h: 100, reaction: 'alive', sound: 'pew' },
  ball: { id: 'ball', glyph: '⚽', look: 'a bouncy ball', x: 650, y: 680, w: 60, h: 60, reaction: 'bounce', sound: 'boing' },
  unicorn: { id: 'unicorn', glyph: '🦄', look: 'a plush unicorn', x: 480, y: 690, w: 80, h: 80, reaction: 'wiggle', sound: 'summon' },
  blocks: { id: 'blocks', glyph: '🧱', look: 'a tower of toy blocks', x: 1010, y: 650, w: 80, h: 90, reaction: 'pop', sound: 'poof' },
} satisfies Record<string, BedroomObject>;
type ToyId = keyof typeof TOYS;

/**
 * Where a magic room's nine toys stand: across the front, clear of the showpiece, of where she lands
 * out of bed, of the grown-ups and of each other (tests/unit/bedrooms.test.ts holds them to it).
 * The room's own three take the first of the `OWN` places.
 */
const OWN: [number, number][] = [[500, 612], [800, 566], [640, 596]];
const REST: [number, number][] = [[290, 655], [396, 697], [585, 692], [745, 668], [885, 690], [1008, 645]];

interface MagicRoom {
  id: string;
  name: string;
  look: string;
  palette: [number, number];
  show: ShowKind;
  colors: number[];
  set: Record<string, string>;
  /** Its own three toys, each instead of one of the nine. */
  toys: (Omit<BedroomObject, 'x' | 'y'> & { instead: ToyId })[];
}

function magic(r: MagicRoom): BedroomSpec {
  const kept = (Object.keys(TOYS) as ToyId[]).filter((t) => !r.toys.some((own) => own.instead === t));
  return {
    id: r.id,
    name: r.name,
    look: r.look,
    palette: r.palette,
    bed: { x: 230, y: 520 },
    door: { x: 1150, y: 430 },
    waker: { x: 1030, y: 470 },
    objects: [
      ...r.toys.map(({ instead: _instead, ...own }, i) => ({ ...own, x: OWN[i]![0], y: OWN[i]![1] })),
      ...kept.map((t, i) => ({ ...TOYS[t], x: REST[i]![0], y: REST[i]![1] })),
    ],
    show: { kind: r.show, x: 610, y: 452, colors: r.colors, set: r.set },
  };
}

export const BEDROOMS: BedroomSpec[] = [
  {
    id: 'julia',
    look: "A four-year-old's cosy, cluttered bedroom seen side-on: star wallpaper, a window, a rug, toy shelves, a wooden floor across the lower half",
    palette: [0x6a4a9a, 0xffd8f0],
    bed: { x: 230, y: 520 },
    door: { x: 1150, y: 430 },
    waker: { x: 1030, y: 470 },
    objects: Object.values(TOYS),
  },
  magic({
    id: 'ice_palace',
    name: 'Ice palace: the snow globe',
    look: 'A hall of an ice palace: walls of pale blue ice, a tall window onto snowy mountains, warm lanterns, a soft white rug on polished ice',
    palette: [0x8ad0f8, 0xe8f6ff],
    show: 'snow_globe',
    colors: [0xffffff, 0xbfeaff, 0x7ad9ff, 0xe0d0ff],
    set: {
      bed: 'a magical bed carved of ice, with a puffy quilt',
      door: 'a friendly door of clear blue ice',
      globe: 'a giant snow globe on a sturdy base, its round glass pale inside',
      snowman: 'a happy snowman of exactly three round snowballs, stick arms on the middle one',
    },
    toys: [
      { id: 'penguin', instead: 'duck', glyph: '🐧', look: 'a wind-up toy penguin with a golden key in its back', w: 86, h: 96, reaction: 'waddle' },
      { id: 'icebell', instead: 'drum', glyph: '🔔', look: 'a big silver bell hung with little icicles on a white stand', w: 90, h: 100, reaction: 'chime' },
      { id: 'snowpopper', instead: 'rocket', glyph: '❄️', look: 'a chubby toy cannon in light blue and white with a snowball in its mouth', w: 104, h: 90, reaction: 'snowshot' },
    ],
  }),
  magic({
    id: 'wizard_tower',
    name: "Wizard's tower: the bubbling cauldron",
    look: "The top room of a wizard's tower: warm stone, shelves of colourful books and glowing bottles, a window with a crescent moon, a starry rug on wooden boards",
    palette: [0x8a5aa8, 0xffc070],
    show: 'cauldron',
    colors: [0xc86bff, 0xff7ad0, 0x7ad9ff, 0xffd23f],
    set: {
      bed: 'a magical bed out of a story, with a starry quilt',
      door: 'a round-topped wooden door with a star on it',
      cauldron: 'a big round cauldron brimming with a bright bubbling glowing brew',
      frog: 'a chubby smiling orange frog in a tiny hat',
      cupcake: 'a tall cupcake with a big swirl of pink frosting and a cherry',
    },
    toys: [
      { id: 'wand', instead: 'lamp', glyph: '🪄', look: 'a magic wand with a big golden star, standing in a small purple cushion', w: 70, h: 104, reaction: 'sparks' },
      { id: 'crystalball', instead: 'ball', glyph: '🔮', look: 'a glowing blue crystal ball on a golden stand', w: 84, h: 100, reaction: 'visions' },
      { id: 'magicbook', instead: 'blocks', glyph: '📖', look: 'a thick red magic book with a friendly face and golden corners', w: 100, h: 92, reaction: 'pages' },
    ],
  }),
  magic({
    id: 'robot_workshop',
    name: 'Robot workshop: the robot in pieces',
    look: "An inventor's sunny workshop: tools and gears on the wall, shelves of robot parts, a window with blue sky, a checked floor with a round rug",
    palette: [0xf0b030, 0xc8b0f0],
    show: 'robot',
    colors: [0xff9a3a, 0x7ad9ff, 0xffd23f, 0x44d95a],
    set: {
      bed: 'a bed built out of a friendly machine, with a quilt',
      door: 'a sliding workshop door with a round window',
      platform: 'a low, wide, round robot-building platform with coloured lamps round its edge, empty on top',
      robot: 'a big friendly toy robot standing upright, its arms hanging clear of its body, two thick legs apart',
    },
    toys: [
      { id: 'magnet', instead: 'robot', glyph: '🧲', look: 'a big red horseshoe magnet with silver tips pointing up, on a small stand', w: 90, h: 98, reaction: 'pull' },
      { id: 'gears', instead: 'teddy', glyph: '⚙️', look: 'three bright cogwheels touching each other on one small stand', w: 104, h: 96, reaction: 'crank' },
      { id: 'springbox', instead: 'blocks', glyph: '🧰', look: 'an open orange toolbox with a smiling yellow face on a bouncy spring', w: 96, h: 104, reaction: 'spring' },
    ],
  }),
  magic({
    id: 'dragon_nest',
    name: "Dragon's nest: the wobbling egg",
    look: "A cosy golden dragon's cave: smooth warm rock, heaps of golden coins and gems against the wall, a wide opening onto blue sky, a woven rug on flat rock",
    palette: [0xe08a3a, 0xffc890],
    show: 'egg',
    colors: [0xffd23f, 0xff9a3a, 0x44d9b0, 0xffffff],
    set: {
      bed: 'a nest-like bed fit for a dragon, with a quilt of scales',
      door: 'a round-topped door of thick wood with golden dragon-scale metal',
      egg: 'a giant patterned dragon egg, whole, in a low ring of twigs and straw',
      dragon: 'an adorable chubby baby dragon with tiny wings and a cheerful smile',
    },
    toys: [
      { id: 'coinchest', instead: 'blocks', glyph: '🪙', look: 'a small wooden treasure chest brimming with golden coins', w: 100, h: 90, reaction: 'coins' },
      { id: 'dragonlamp', instead: 'lamp', glyph: '🏮', look: 'a round clay lantern shaped like a smiling baby dragon with its mouth open', w: 90, h: 92, reaction: 'flame' },
      { id: 'bonechimes', instead: 'drum', glyph: '🦴', look: 'a toy xylophone made of six cream bones with two beaters', w: 112, h: 80, reaction: 'tune' },
    ],
  }),
  magic({
    id: 'hero_base',
    name: 'Hero base: the jetpack',
    look: 'A secret superhero base high over a bright cartoon city: a wide window with sunny skyscrapers, bold red, blue and yellow panels, a star rug on a glossy floor',
    palette: [0xd83a3a, 0x3a8af0],
    show: 'jetpack',
    colors: [0xffd23f, 0xff5a3a, 0x3aa0ff, 0xffffff],
    set: {
      bed: 'a bed in the shape of a sleek hero vehicle, with a quilt',
      door: 'a sliding hero door with a big bold star',
      stand: 'a low round launch pad with one short sturdy post, empty',
      jetpack: 'a chunky child-sized jetpack with two fat rocket tubes, switched off',
    },
    toys: [
      { id: 'cape', instead: 'teddy', glyph: '🦸', look: 'a small red superhero cape with a yellow star on a short coat stand', w: 84, h: 108, reaction: 'swoop' },
      { id: 'punchbag', instead: 'unicorn', glyph: '🥊', look: 'a round blue punching bag with a yellow star on a springy stand', w: 80, h: 110, reaction: 'punch' },
      { id: 'signallight', instead: 'lamp', glyph: '🔦', look: 'a chunky yellow searchlight on a stand, tilted up', w: 92, h: 100, reaction: 'beam' },
    ],
  }),
  magic({
    id: 'jungle_treehouse',
    name: 'Jungle treehouse: the vine and the monkeys',
    look: 'The inside of a jungle treehouse: a thick trunk, plank walls, a leafy roof with strong branches, a wide window onto a waterfall, a leaf rug on wooden boards',
    palette: [0x4a9a3a, 0xf0b060],
    show: 'vine',
    colors: [0x7be04a, 0xffd23f, 0xff7a3a, 0xffffff],
    set: {
      bed: 'a treehouse bed out of the jungle, with a quilt',
      door: 'a round-topped plank door with vines',
      vine: 'one long straight jungle vine like a rope, a flower on it, a round wooden swing seat at its end',
      monkey_a: 'a cheeky smiling monkey sitting, one arm up ready to throw',
      monkey_b: 'another monkey sitting, both arms up ready to catch',
      banana: 'one yellow banana',
    },
    toys: [
      { id: 'parrot', instead: 'duck', glyph: '🦜', look: 'a bright red, yellow and blue parrot on a small wooden perch', w: 80, h: 112, reaction: 'parrot' },
      { id: 'bongos', instead: 'drum', glyph: '🪘', look: 'a pair of wooden bongo drums with zigzag patterns', w: 106, h: 84, reaction: 'bongos' },
      { id: 'sloth', instead: 'teddy', glyph: '🦥', look: 'a sleepy smiling sloth hugging a short tree stump', w: 92, h: 96, reaction: 'yawn' },
    ],
  }),
  magic({
    id: 'desert_palace',
    name: 'Desert palace: the flying carpet and the genie',
    look: 'A sunny desert palace room: sand-coloured walls with mosaic tiles, tall arches onto golden dunes, billowing curtains, hanging golden lamps, a polished floor',
    palette: [0xf0a040, 0x40c0c0],
    show: 'carpet',
    colors: [0xffd23f, 0x2ad0c0, 0xff8a3a, 0xffffff],
    set: {
      bed: 'a low golden palace bed heaped with cushions',
      door: 'a palace door with a pointed onion-shaped top',
      carpet: 'a flying carpet, flat with gently waving edges and golden tassels',
      lamp: 'a big shiny golden magic oil lamp on a small cushion',
      genie: 'a round jolly genie with his arms open, his body ending in a curl of smoke',
    },
    toys: [
      { id: 'camel', instead: 'unicorn', glyph: '🐪', look: 'a stuffed toy camel with a red and gold saddle blanket', w: 104, h: 100, reaction: 'gallop' },
      { id: 'snakebasket', instead: 'rocket', glyph: '🐍', look: 'a round woven basket with a smiling green toy snake popping out', w: 88, h: 108, reaction: 'charm' },
      { id: 'puffer', instead: 'lamp', glyph: '🧴', look: 'a fancy round blue glass bottle with a golden squeeze puffer', w: 80, h: 92, reaction: 'puff' },
    ],
  }),
  magic({
    id: 'clock_tower',
    name: 'Clock tower: the giant clock lever',
    look: 'The room behind the face of a great clock tower: a giant round window, huge shiny brass gears, ropes and golden bells, warm wood, a round rug on boards',
    palette: [0xa86a3a, 0x2a9a90],
    show: 'clock',
    colors: [0xffd23f, 0xff9a3a, 0x40d0c0, 0xffffff],
    set: {
      bed: 'a bed made of an enormous golden watch, with a quilt',
      door: 'a round-topped door with a big brass gear in its middle',
      clock: 'a tall grand clock with one big round plain cream face with dots round its edge, no hands and no numbers',
      lever: 'one long upright metal lever with a big shiny red ball at its top',
    },
    toys: [
      { id: 'cuckoo', instead: 'duck', glyph: '🐦', look: 'a small wooden cuckoo clock on a stand, a little blue bird looking out of its door', w: 86, h: 110, reaction: 'cuckoo' },
      { id: 'hourglass', instead: 'lamp', glyph: '⏳', look: 'a big hourglass with orange sand in a golden frame', w: 72, h: 104, reaction: 'sand' },
      { id: 'spinningtop', instead: 'ball', glyph: '🪀', look: 'a big wooden spinning top with bright stripes', w: 84, h: 90, reaction: 'spin' },
    ],
  }),
];

export const BEDROOM_BY_ID: Record<string, BedroomSpec> = Object.fromEntries(BEDROOMS.map((b) => [b.id, b]));

/** A room's background, and one picture of its set. */
export const bedroomArt = (room: string): string => `room_bedroom_${room}`;
export const bedsetArt = (room: string, piece: string): string => `bedset_${room}_${piece}`;

/** The pictures of a magic room's set, by piece: the bed, the door, its showpiece's. Her own room has the house's props instead. */
export function setPieces(b: BedroomSpec): Record<string, SetPiece> {
  return b.show ? { ...BED_AND_DOOR, ...SHOW_PIECES[b.show.kind] } : {};
}

/** Every picture a bedroom draws. */
export function bedroomPictures(b: BedroomSpec): string[] {
  return [bedroomArt(b.id), ...b.objects.map((o) => `obj_${o.id}`), ...(b.show ? Object.keys(setPieces(b)).map((p) => bedsetArt(b.id, p)) : ['prop_bed', 'prop_door'])];
}
