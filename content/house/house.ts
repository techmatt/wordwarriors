/**
 * The house, as data: bedrooms, the hub, and the side rooms.
 *
 * An episode starts in a bedroom (one now; more are more entries here),
 * walks into the small main house (the hub), and fetches things from side
 * rooms through the hub's doors. The villain's mood (`CharacterSpec.house`)
 * is laid over every room at run time, so no room art is villain-specific.
 *
 * Art ids derived here: `room_bedroom_<id>`, `obj_<object id>`, `room_hub`,
 * `room_side_<id>`. Positions are design pixels (1280×720), feet of the thing.
 */

export type Reaction = 'wiggle' | 'pop' | 'alive' | 'bounce' | 'glow' | 'squeak';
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
  sound: ReactionSound;
}

export interface BedroomSpec {
  id: string;
  look: string;
  palette: [number, number];
  /** Where she wakes up (the bed is drawn there). */
  bed: { x: number; y: number };
  /** The way out to the hub; sparkles if she has not found it after a while. */
  door: { x: number; y: number };
  /** Where the waking dad stands to give the news. */
  waker: { x: number; y: number };
  objects: BedroomObject[];
}

export const BEDROOMS: BedroomSpec[] = [
  {
    id: 'julia',
    look: "A four-year-old's cosy, cluttered bedroom seen side-on: star wallpaper, a window, a rug, toy shelves, a wooden floor across the lower half",
    palette: [0x6a4a9a, 0xffd8f0],
    bed: { x: 230, y: 520 },
    door: { x: 1150, y: 430 },
    waker: { x: 1030, y: 470 },
    objects: [
      { id: 'teddy', glyph: '🧸', look: 'a floppy teddy bear', x: 420, y: 450, w: 90, h: 90, reaction: 'alive', sound: 'boing' },
      { id: 'drum', glyph: '🥁', look: 'a toy drum with sticks', x: 560, y: 600, w: 90, h: 90, reaction: 'bounce', sound: 'shout' },
      { id: 'rocket', glyph: '🚀', look: 'a toy rocket on a launch pad', x: 700, y: 440, w: 90, h: 110, reaction: 'pop', sound: 'whoosh' },
      { id: 'lamp', glyph: '💡', look: 'a night-light shaped like a bulb', x: 330, y: 650, w: 70, h: 80, reaction: 'glow', sound: 'zap' },
      { id: 'duck', glyph: '🦆', look: 'a rubber duck', x: 840, y: 620, w: 70, h: 70, reaction: 'squeak', sound: 'oink' },
      { id: 'robot', glyph: '🤖', look: 'a wind-up toy robot', x: 770, y: 540, w: 90, h: 100, reaction: 'alive', sound: 'pew' },
      { id: 'ball', glyph: '⚽', look: 'a bouncy ball', x: 650, y: 680, w: 60, h: 60, reaction: 'bounce', sound: 'boing' },
      { id: 'unicorn', glyph: '🦄', look: 'a plush unicorn', x: 480, y: 690, w: 80, h: 80, reaction: 'wiggle', sound: 'summon' },
      { id: 'blocks', glyph: '🧱', look: 'a tower of toy blocks', x: 1010, y: 650, w: 80, h: 90, reaction: 'pop', sound: 'poof' },
    ],
  },
];

export interface SideRoomSpec {
  id: string;
  name: string;
  look: string;
  glyph: string;
  palette: [number, number];
  /** Three places the answer objects stand. */
  spots: [number, number][];
  /** Where she comes in: above the dialogue box along the bottom (item 024), so it never hides her. */
  entry: { x: number; y: number };
  /**
   * Bank words its backdrop art plainly paints (hunt 12, M85: the hideout's treasure chest behind
   * JORMUNGANDR DOES NOT LIKE THE CHEST). Never the attic's counter word when this
   * is the counter room (`planInput`'s `notCounter`), since the picture is on screen while she reads it.
   * Listed for the counter rooms (the attic and every place's secret room) from their art; hunt 13 re-read
   * them for item 178's words (a cave, a pond, torches as FLAME, a sword in a stone, castles out of windows), item 198 for its own (heaps of gold, ringed globes).
   */
  pictures?: string[];
}

const SPOTS: [number, number][] = [[300, 470], [640, 470], [980, 470]];
const ENTRY = { x: 640, y: 580 };
function room(id: string, name: string, glyph: string, palette: [number, number], look: string, pictures?: string[]): SideRoomSpec {
  return { id, name, look, glyph, palette, spots: SPOTS, entry: ENTRY, ...(pictures ? { pictures } : {}) };
}

/** Side rooms off the hub. Two are picked per episode for the fetch games; `attic` is the counter room. */
export const SIDE_ROOMS: SideRoomSpec[] = [
  room('kitchen', 'Kitchen', '🍳', [0xffe0b0, 0xc89a6a], 'A cartoon family kitchen: counters, a fridge with drawings, pots on hooks, a tiled floor'),
  room('playroom', 'Playroom', '🧸', [0xb0e0ff, 0xff9ad5], 'A bright playroom: toy boxes, a slide, beanbags, a carpet with a road map'),
  room('garage', 'Garage', '🔧', [0x9aa6b8, 0x5a6a7a], "A tidy garage: a workbench, bikes on the wall, Dada Jason's sedan under a sheet"),
  { id: 'attic', name: 'Attic', look: 'A secret attic: sloped roof beams, old trunks, a round window with moonlight, cobwebs, a treasure-hunt feeling', glyph: '🧭', palette: [0x5a3a2a, 0xffc87a], spots: [[300, 480], [640, 480], [980, 480]], entry: { x: 640, y: 580 }, pictures: ['chest', 'web', 'rug', 'jug', 'moon', 'star', 'night', 'book', 'horse'] },
];

/** The home's fetch rooms (everything in the house but the counter room). */
export const FETCH_ROOMS = SIDE_ROOMS.filter((r) => r.id !== 'attic').map((r) => r.id);
export const COUNTER_ROOM = 'attic';

/**
 * Quest places (item 025): where an ally takes her to train instead of the
 * house (content/house/quests.ts says who goes where). A place is a hub of its
 * own (`room_place_<id>`, laid out like the house's hub: the helper, the two
 * gift spots, two doors, a secret door and the way out) and its side rooms
 * (`room_side_<id>`): two fetch rooms and the secret room for the counter
 * sentence. `home` is the house itself, for an ally with no quest place.
 */
export interface PlaceSpec {
  id: string;
  /** Short name, for logs and the grown-ups page. */
  name: string;
  /** The journey map's stop icon and the secret door's plaque. */
  glyph: string;
  /** The hub's art brief. */
  look: string;
  palette: [number, number];
  /** The two fetch rooms (doors a and b), as side rooms. */
  rooms: SideRoomSpec[];
  /** The secret room behind the secret door, where the counter sentence is. */
  secret: SideRoomSpec;
  /**
   * Where the villain's floor decals lie in this hub, `[x, y, w, h]`, when its
   * art's floor is not the house hub's (the treehouse deck ends higher, with
   * treetops below it). Default: the hub's walking floor.
   */
  moodFloor?: [number, number, number, number];
  /** Open sky where the house has a back wall: the villain's mess all lies on the floor (item 030). */
  outdoor?: boolean;
  /** What the Stretchy Bridge crosses in this place's rooms (`gapFor`). */
  gap: BridgeGap;
}

/**
 * The Stretchy Bridge's gap (item 054, src/scenes/BridgeRoom.ts): what its
 * stepping stones cross, drawn by the game over the room's floor. In the
 * house the floor is lava (the game every child plays on the sofa); each
 * quest place has the gap that fits it (`PlaceSpec.gap`).
 */
export type BridgeGap = 'lava' | 'river' | 'chasm';

/**
 * Secret rooms shared by the places drawn after the first eight (art budget,
 * item 025): any place may use it as its secret room.
 */
const HIDEOUT = room('secret_hideout', 'Secret Hideout', '💎', [0x2a2a4a, 0x9ad8ff], 'A secret hideout: a cosy hidden cave with glowing blue and pink crystals, a little lantern, an old treasure chest, a treasure-hunt feeling', ['chest', 'rock', 'cave', 'pond', 'vase', 'treasure']);

export const PLACES: PlaceSpec[] = [
  {
    id: 'treehouse', name: 'Treehouse Workshop', glyph: '🌳', palette: [0x8ad7a0, 0xa0683a], gap: 'river',
    outdoor: true,
    look: "Dada Matt's secret treehouse workshop high in a giant oak tree, seen side-on: a wide wooden deck floor across the lower half, rope railings, half-built wooden towers, tool racks, leafy branches and sunbeams all around",
    moodFloor: [80, 445, 1120, 105],
    rooms: [
      room('lumber_loft', 'Lumber Loft', '🌲', [0xc89a6a, 0x6a4a2a], 'The lumber loft in the treehouse: stacks of planks, a big saw bench, a pulley crane with a rope, sawdust on the floorboards, leaves at the windows'),
      room('tool_hut', 'Tool Hut', '🔧', [0xa0683a, 0xffd8a0], 'The tool hut up in the branches: pegboards of hammers and spanners, a long workbench, jars of nails and screws, a round window full of leaves'),
    ],
    secret: room('treetop_lookout', 'Treetop Lookout', '🔭', [0x2a3a6a, 0xffd23f], 'The secret treetop lookout above the leaves at night: a round wooden platform, a brass telescope, a little flag, the moon and stars, a treasure-hunt feeling', ['flag', 'moon', 'star', 'night', 'leaf']),
  },
  {
    id: 'forest_gym', name: 'Forest Gym', glyph: '🏋️', palette: [0x6ac46a, 0xc89a6a], gap: 'river',
    outdoor: true,
    look: "Dada Matt's secret gym in the forest, seen side-on: a sunny clearing with a grassy floor across the lower half, log benches, round stone weights, tree-trunk pull-up bars and a rope climb hanging from a big branch, tall trees all around",
    rooms: [
      room('boulder_yard', 'Boulder Yard', '⛰️', [0x8a8a7a, 0x6ac46a], 'The boulder yard in the forest: round rocks of every size to lift, a stack of log barbells, a little stream with stepping stones, ferns'),
      room('climb_rocks', 'Climbing Rocks', '🧗', [0x9a7a5a, 0x6ac46a], 'The climbing rocks in the forest: a friendly mossy cliff with bright coloured climbing holds, ropes and a squashy crash mat, ferns and flowers all round'),
    ],
    secret: room('waterfall_cave', 'Waterfall Cave', '💧', [0x2a5a7a, 0x9ad8ff], 'A secret cave behind a waterfall: a sparkling curtain of falling water, glowing crystals in the rock, a golden trophy on a stone, a treasure-hunt feeling', ['rock', 'cave', 'pond']),
  },
  {
    id: 'hacker_den', name: 'Hacker Den', glyph: '💻', palette: [0x1a1a3a, 0x3ae0ff], gap: 'chasm',
    look: "Dada Matt's secret hacker den in a neon city, seen side-on: a cosy loft with glowing screens of abstract shapes, tidy cables, beanbags, a dark floor across the lower half, a big window on a rainy neon skyline, cyan and magenta lights (no letters or numbers on any screen)",
    rooms: [
      room('server_room', 'Server Room', '🖥️', [0x1a2a4a, 0x3ae0ff], 'The server room: tall blinking server racks, cool blue light, neat cable bundles, a shiny floor (no letters or numbers anywhere)'),
      room('drone_hangar', 'Drone Hangar', '🛸', [0x2a2d42, 0xff4ad8], 'The drone hangar: round landing pads with painted circles, little drones on charging docks, robot tool arms, a big hangar door with neon light (no letters or numbers anywhere)'),
    ],
    secret: room('mainframe_core', 'Mainframe Core', '💠', [0x0a0a2a, 0x3ae0ff], 'The secret mainframe core: a huge glowing crystal computer core in the middle of a round chamber, rings of cyan and magenta light, a treasure-hunt feeling (no letters or numbers anywhere)'),
  },
  {
    // Not a sword: on the journey map a sword is a battle (item 039).
    id: 'rune_dojo', name: 'Rune Dojo', glyph: '🥋', palette: [0x2a4aa0, 0xd8f0ff], gap: 'chasm',
    outdoor: true,
    look: "Dada Matt's rune dojo on a mountain top, seen side-on: a polished wooden training floor across the lower half, sword racks, glowing blue rune stones, paper lanterns, snowy peaks and clouds behind",
    rooms: [
      // Not swords: on a door, as on the journey map, swords are a battle (item 039).
      room('sword_yard', 'Sword Yard', '🎯', [0xe8c890, 0x2a4aa0], 'The sword yard of the mountain dojo: straw training dummies, wooden practice swords on racks, a sand circle, blue banners with rune shapes, peaks behind'),
      room('spell_library', 'Spell Library', '📚', [0x3a2a6a, 0x7ab8ff], 'The spell library of the mountain dojo: tall shelves of spell books, floating candles, a big crystal ball on a stand, a ceiling painted with stars'),
    ],
    secret: room('crystal_vault', 'Crystal Vault', '💎', [0x1a2a5a, 0x7ab8ff], 'The secret crystal vault deep in the mountain: glowing blue crystals, a stone pedestal, a round rune door, a treasure-hunt feeling', ['rock', 'cave', 'pond', 'flame']),
  },
  {
    id: 'secret_kitchen', name: 'Secret Kitchen', glyph: '👨‍🍳', palette: [0xfff1d6, 0xe63946], gap: 'lava',
    look: "Dada Jason's secret kitchen hidden under the city, seen side-on: a huge cheerful restaurant kitchen with shiny copper pots, a giant pizza oven, hanging herbs, a checkered floor across the lower half, steam and twinkly lights",
    rooms: [
      room('pantry', 'Pantry', '🧀', [0xffd8a0, 0xc89a6a], 'The giant pantry of the secret kitchen: towering shelves of jars, flour sacks, cheese wheels, strings of garlic, a rolling ladder'),
      // 🧁, not 🥐 (hunt 12, M84: the croissant on its disc read as a big letter C) nor 🎂 / 🍞 (CAKE's and BUN's pictures).
      room('bakery', 'Bakery', '🧁', [0xffe0b0, 0xff8c42], 'The bakery corner of the secret kitchen: ovens glowing warm, racks of bread and cakes, a giant mixer, flour dust in the air'),
    ],
    secret: room('sweet_cellar', 'Sweet Cellar', '🍫', [0x5a3a2a, 0xff9ad5], 'The secret dessert cellar: a chocolate fountain, ice-cream barrels, giant candy jars, fairy lights, a treasure-hunt feeling', ['cake']),
  },
  {
    id: 'knight_camp', name: "Knights' Camp", glyph: '🏰', palette: [0x6ac46a, 0xe63946], gap: 'river',
    outdoor: true,
    look: "Dada Jason's knights' training camp outside a castle, seen side-on: striped tents, a practice field of trampled grass across the lower half, weapon racks, bright banners, a castle on the hill behind",
    rooms: [
      room('armoury', 'Armoury', '🛡️', [0x8a8a9a, 0xe63946], 'The armoury tent of the knights camp: shiny suits of armour on stands, round shields on the walls, a forge glowing in the corner, a straw floor'),
      room('practice_ring', 'Practice Ring', '🎯', [0xc8a07a, 0xffd23f], 'The practice ring of the knights camp: a wooden fence ring, round straw targets, a wooden horse on wheels, flags flapping'),
    ],
    secret: room('tower_room', 'Tower Room', '🧭', [0x4a4a5a, 0xffc87a], 'The secret room at the top of the castle tower: a round stone room, a great round window, an old chest, a sword stuck in a stone, torches, a treasure-hunt feeling', ['chest', 'rock', 'sword', 'castle', 'flame', 'vase', 'flag']),
  },
  {
    id: 'moon_tower', name: 'Purple Moon Tower', glyph: '🌙', palette: [0x3a1a5a, 0xb04aff], gap: 'chasm',
    look: "Dada Jason's purple-moon tower, seen side-on: a friendly wizard tower room with a huge round window full of a giant purple moon, bubbling cauldrons, stacks of spell books, candles, a stone floor across the lower half; cosy and magical, not scary",
    rooms: [
      room('potion_room', 'Potion Room', '🧪', [0x2a1a4a, 0xff9ad5], 'The potion room of the purple-moon tower: shelves of glowing bottles, a bubbling cauldron, drying herbs, a big mushroom stool; cosy, not scary'),
      room('imp_nursery', 'Imp Nursery', '😈', [0x4a2a6a, 0xffd23f], 'The imp playroom of the purple-moon tower: tiny hammocks, little toy broomsticks, a heap of cushions, purple bunting, a rocking chair; cosy, not scary'),
    ],
    secret: room('star_observatory', 'Star Observatory', '🔭', [0x0a0a2a, 0xb04aff], 'The secret observatory at the very top of the tower: a big brass telescope, a domed roof open to the stars, star charts, a treasure-hunt feeling', ['chest', 'castle', 'planet', 'star', 'night', 'book']),
  },
  {
    id: 'bubble_castle', name: 'Bubble Castle', glyph: '💭', palette: [0xd8f0ff, 0xff9ad5], gap: 'river',
    outdoor: true,
    look: "Ellie's bubble castle in the clouds, seen side-on: a soft fluffy cloud floor across the lower half, pastel towers, giant floating rainbow bubbles, rainbow bridges and a sparkly fountain",
    rooms: [
      room('bubble_baths', 'Bubble Baths', '🛁', [0xbfefff, 0xff9ad5], 'The bubble baths of the cloud castle: big shell-shaped bathtubs overflowing with rainbow bubbles, yellow rubber ducks, a bubble slide'),
      room('toy_cloud', 'Toy Cloud', '🧸', [0xfff0f8, 0x9ad8ff], 'The toy cloud of the cloud castle: soft clouds piled with giant soft toys, a cloud trampoline, kites in a pastel sky'),
    ],
    secret: room('rainbow_room', 'Rainbow Room', '🌈', [0x9ad8ff, 0xffd23f], 'The secret rainbow room of the cloud castle: a rainbow arching across, glittering stars, a crystal treasure chest, a treasure-hunt feeling', ['chest', 'castle', 'treasure', 'star']),
  },
  {
    id: 'dragon_mountain', name: 'Dragon Mountain', glyph: '🐉', palette: [0xffb15a, 0x6a4a3a], gap: 'lava',
    outdoor: true,
    look: 'A dragon mountain, seen side-on: a sunny wide ledge high on a mountain with warm rock across the lower half, big straw dragon nests with golden eggs, clouds below and a far-off smoking volcano',
    rooms: [
      room('egg_nest', 'Egg Nest', '🥚', [0xe8c890, 0xff7b3a], 'The nest cave of the dragon mountain: soft straw nests with big spotted dragon eggs, warm glowing rocks, a sunny cave mouth'),
      room('flight_cliff', 'Flight Cliff', '☁️', [0x8ad7ff, 0xc89a6a], 'The flying cliff of the dragon mountain: a high rocky ledge with wind streamers, clouds below, a rope swing on a dead tree'),
    ],
    secret: HIDEOUT,
  },
  {
    // Item 111: Seraphina's own (Matt: from Seraphina's Secret, where she
    // raises baby dragons her dad does not know about).
    id: 'dragon_hatchery', name: 'Secret Dragon Hatchery', glyph: '🐲', palette: [0xffd6a5, 0xff9ad5], gap: 'river',
    look: "Seraphina's secret dragon hatchery, hidden in a big hollow under the roots of a giant old tree, seen side-on: a soft floor of straw and moss across the lower half, round straw nests holding big speckled pastel dragon eggs, a curtain of hanging ivy over the entrance to hide it from grown-ups, little glowing lanterns, warm stones and a blanket fort, cosy and secret",
    rooms: [
      room('snack_corner', 'Dragon Snack Corner', '🍓', [0xff9ad5, 0xffd6a5], 'The feeding corner of the secret dragon hatchery: little wooden feeding bowls on the straw, baskets of strawberries and blueberries, a toy wagon full of apples, a little hammock, cosy roots overhead'),
      room('hatching_nook', 'Hatching Nook', '🥚', [0xffc87a, 0xb04aff], 'The hatching nook of the secret dragon hatchery: speckled dragon eggs tucked under knitted blankets in soft nests, warm glowing stones, a little crack in one egg, hanging lanterns, tree roots curling overhead'),
    ],
    secret: HIDEOUT,
  },
  {
    id: 'ice_castle', name: 'Ice Castle', glyph: '❄️', palette: [0xd8f0ff, 0x7cc7ff], gap: 'chasm',
    look: 'A sparkly ice castle hall, seen side-on: crystal pillars, a frozen fountain, falling snowflakes, a shiny ice floor dusted with snow across the lower half',
    rooms: [
      room('snow_garden', 'Snow Garden', '⛄', [0xf0faff, 0x7cc7ff], 'The snow garden of the ice castle: friendly snowmen, ice sculptures of animals, frosty trees, soft snow underfoot'),
      room('skating_pond', 'Skating Pond', '⛸️', [0xbfefff, 0x5a8ac8], 'The skating pond of the ice castle: a frozen pond, little wooden sledges, snowy fir trees, twinkling lights'),
    ],
    secret: HIDEOUT,
  },
  {
    id: 'desert_oasis', name: 'Desert Oasis', glyph: '🌴', palette: [0xffe8b0, 0x1fb5a8], gap: 'river',
    outdoor: true,
    look: 'A desert oasis, seen side-on: palm trees, a sparkling blue pool, colourful striped tents, warm sand across the lower half, dunes and a pyramid far away',
    rooms: [
      room('bazaar_tent', 'Bazaar Tent', '🏮', [0xc83a5a, 0xffc857], 'The bazaar tent of the oasis: piles of rugs and cushions, hanging lanterns, baskets of fruit, a striped canvas roof'),
      room('sand_dunes', 'Sand Dunes', '🐪', [0xffb15a, 0xffe8b0], 'The sand dunes by the oasis: rolling golden dunes, a flying carpet resting on the sand, a friendly half-buried statue head'),
    ],
    secret: HIDEOUT,
  },
  {
    id: 'sea_grotto', name: 'Sea Grotto', glyph: '🐚', palette: [0x2a7ab4, 0x9ad8ff], gap: 'river',
    outdoor: true,
    look: 'An underwater grotto, seen side-on: bright coral, swaying sea plants, rising bubbles, a sandy floor across the lower half, sunbeams through the water, little friendly fish',
    rooms: [
      room('coral_garden', 'Coral Garden', '🐠', [0xff9ad5, 0x2a7ab4], 'The coral garden under the sea: towers of pink and orange coral, sea anemones, shells on the sand, bubbles'),
      room('shipwreck', 'Shipwreck', '⚓', [0x6a4a2a, 0x2a7ab4], 'A friendly sunken ship under the sea: a tilted wooden deck, a big ship wheel, barrels and a little treasure chest, fish swimming through'),
    ],
    secret: HIDEOUT,
  },
  {
    // Item 030: Scar's own, when he joined the active cast.
    id: 'robot_workshop', name: 'Robot Workshop', glyph: '🤖', palette: [0x2a2d42, 0xffc233], gap: 'lava',
    look: "Scar's robot workshop, seen side-on: a bright, tidy workshop with a shiny metal floor across the lower half, a small gold charging pod glowing orange, robot arms on the walls, shelves of gears and springs, warm yellow lights and a big round window on a starry sky (no letters or numbers anywhere)",
    rooms: [
      room('parts_bay', 'Parts Bay', '⚙️', [0x5a6a7a, 0xffc233], 'The parts bay of the robot workshop: bins of colourful gears, springs and bolts, a little conveyor belt, a workbench with tools, a shiny metal floor (no letters or numbers anywhere)'),
      room('rocket_pad', 'Rocket Pad', '🚀', [0x1a2a4a, 0xff9a3c], 'The rocket test pad of the robot workshop: a round launch pad with painted rings, scorch marks, little practice rockets on stands, a big open roof hatch with blue sky (no letters or numbers anywhere)'),
    ],
    secret: HIDEOUT,
  },
  // Item 114: the second wave of allies, each with a place of their own.
  {
    // Ozymandias (Matt): from Antarctica, with a spaceship.
    id: 'iceberg_launchpad', name: 'Iceberg Launch Pad', glyph: '🐧', palette: [0xd8f0ff, 0x2a5ab4], gap: 'chasm',
    outdoor: true,
    look: "Ozymandias's launch pad on a giant Antarctic iceberg, seen side-on: a wide flat snowy ice floor across the lower half, a tall shiny silver rocket ship with round portholes and royal-blue fins standing at the far right edge, little penguins waddling far off, a dark-blue polar sky with twinkling stars and a soft pink-and-violet aurora, distant icebergs in a calm sea (no letters or numbers anywhere)",
    rooms: [
      room('rocket_cockpit', 'Rocket Cockpit', '🚀', [0x2a3a6a, 0xc0c8d8], 'The cockpit inside the silver rocket ship: big round portholes onto stars and a snowy iceberg, chunky friendly buttons and levers in bright colours, a big padded captain\'s chair, a tiny penguin-sized seat beside it, a shiny metal floor (no letters or numbers anywhere)'),
      room('penguin_slide', 'Penguin Slide', '🛷', [0xe8f6ff, 0x7cc7ff], 'The penguin slide on the iceberg: a long twisty ice slide down a snowy slope, a row of little snow sledges, a cosy igloo, fishing holes in the ice with buckets beside them, a starry sky (no letters or numbers anywhere)'),
    ],
    secret: HIDEOUT,
  },
  {
    // Moriarty: a playful puzzle-loving gentleman, never sinister.
    id: 'puzzle_library', name: 'Puzzle Library', glyph: '🧩', palette: [0x6a3a2a, 0xf4a261], gap: 'chasm',
    look: "Moriarty's secret puzzle library, seen side-on: tall wooden bookshelves with rolling ladders, books with plain blank spines, brass clockwork gadgets ticking on the shelves, big brass gears turning on the walls, a giant half-finished jigsaw on a low table, a cosy armchair and warm lamps, a polished wooden floor across the lower half; playful and cosy, not spooky (no letters or numbers anywhere)",
    rooms: [
      room('clockwork_workshop', 'Clockwork Workshop', '⚙️', [0x8a5a2a, 0xffd23f], 'The clockwork workshop of the puzzle library: a long workbench of brass gears, springs and tiny tools, a wind-up toy mouse and a clockwork bird, big turning cogs on the wall, warm lamplight, a wooden floor (no letters or numbers anywhere)'),
      room('trapdoor_slides', 'Trapdoor Slides', '🎢', [0x4a2a5a, 0xf4a261], 'The trapdoor room of the puzzle library: round trapdoors in the floorboards with curly slides spiralling down out of them, rope pulls and brass levers, shelves of puzzle boxes, a big squashy cushion pile to land on, warm lamplight; playful, not spooky (no letters or numbers anywhere)'),
    ],
    secret: HIDEOUT,
  },
  {
    // Bluerilla: Julia's plush gorilla come to life, a gentle giant.
    id: 'jungle_treetops', name: 'Jungle Treetops', glyph: '🍌', palette: [0x3a9a4a, 0xffe14a], gap: 'river',
    outdoor: true,
    look: "Bluerilla's cosy home high in the jungle treetops, seen side-on: a big wide treehouse deck of thick wooden planks filling the whole lower half of the picture right down to the bottom edge, a giant soft nest of leaves and fluffy blankets on the branches, bunches of yellow bananas hanging everywhere, long vines and rope swings, bright jungle flowers, a waterfall far behind, warm sunlight",
    rooms: [
      room('banana_grove', 'Banana Grove', '🍌', [0x6ac46a, 0xffe14a], 'The banana grove in the jungle: tall banana trees heavy with yellow bunches, woven baskets full of bananas, a big comfy log to sit on, butterflies and flowers, a soft mossy floor'),
      room('stomping_clearing', 'Stomping Clearing', '🥁', [0x9a7a4a, 0x2a4aa8], 'The stomping clearing in the jungle: a sunny round clearing with big hollow-log drums, round stepping stones to stomp on, splashy puddles, giant leaves and flowers all round, a soft dirt floor'),
    ],
    secret: HIDEOUT,
  },
];

export const PLACE_BY_ID: Record<string, PlaceSpec> = Object.fromEntries(PLACES.map((p) => [p.id, p]));
/** The house itself, for a quest with no place of its own. */
export const HOME = 'home';

/** Every side room: the house's, then each place's (a shared secret room once). */
export const ALL_SIDE_ROOMS: SideRoomSpec[] = [...new Map([...SIDE_ROOMS, ...PLACES.flatMap((p) => [...p.rooms, p.secret])].map((r) => [r.id, r])).values()];

export const SIDE_ROOM_BY_ID: Record<string, SideRoomSpec> = Object.fromEntries(ALL_SIDE_ROOMS.map((r) => [r.id, r]));

/**
 * Side rooms in the open air (hunt 11): a yard, a cliff, a clearing, the sky, an observatory's open dome,
 * an indoor place's garden. A place's `outdoor` covers only its hub; in these rooms the villain's wall decals hung in mid-air (a potion over the forest's
 * boulder yard, behind Charge the Spell's rune bar), so their mess, like an outdoor hub's, all lies on
 * the floor (`floorOnly`, src/world/houseMood.ts). Tents, caves, the cockpit and the library have walls.
 */
export const OUTDOOR_ROOMS: ReadonlySet<string> = new Set([
  'treetop_lookout', 'boulder_yard', 'climb_rocks', 'sword_yard', 'practice_ring', 'toy_cloud', 'rainbow_room',
  'flight_cliff', 'sand_dunes', 'coral_garden', 'penguin_slide', 'banana_grove', 'stomping_clearing',
  'snow_garden', 'skating_pond', 'star_observatory',
]);

/** A side room's gap: its place's (a shared secret room takes the first place that has it), else the house's lava. */
export function gapFor(roomId: string): BridgeGap {
  const place = PLACES.find((p) => p.rooms.some((r) => r.id === roomId) || p.secret.id === roomId);
  return place?.gap ?? 'lava';
}

/** The hub's art: the house's `room_hub`, or a place's own. */
export const hubArt = (place: string) => (place === HOME ? 'room_hub' : `room_place_${place}`);

/**
 * The entry hall (item 033): the home warm-up, between the bedroom and the
 * quest. Nine pictures (no words on them, item 059) stand on the floor in three staggered rows
 * (`spots`, feet positions, back row first); the grown-ups wait by the front
 * door on the right, which appears once she has grabbed the right thing.
 */
export const ENTRY_HALL = {
  look: 'The front entry hall of a cosy family house seen side-on: a coat rack with coats and a scarf, wellington boots on a mat, a little bench, a mirror and a potted plant at the edges, a wooden floor across the lower half',
  palette: [0xfff0d8, 0x9a6a4a] as [number, number],
  // Where she comes in from the bedroom: the left, by the stairs.
  start: { x: 110, y: 600 },
  spots: [
    { x: 250, y: 420 }, { x: 520, y: 420 }, { x: 790, y: 420 },
    { x: 340, y: 550 }, { x: 610, y: 550 }, { x: 880, y: 550 },
    { x: 250, y: 680 }, { x: 520, y: 680 }, { x: 790, y: 680 },
  ],
  helper: { x: 1050, y: 560 },
  waker: { x: 1170, y: 660 },
  door: { x: 1150, y: 430 },
} as const;

/**
 * The hub: a small main room with the helper, two gift spots (she finds the
 * gift word written over one, item 207), two side-room doors, a hidden counter
 * door (appears after the retreat) and the front door (opens once both side
 * rooms are done).
 */
export const HUB = {
  look: 'The small main room of a cosy house seen side-on: a sofa, a rug, a staircase, family pictures, a wooden floor across the lower half; three inner doors along the back wall and a big front door on the right',
  palette: [0xffe8c8, 0x8a5a3a] as [number, number],
  // Where she lands from the bedroom: below and between the gift's two spots,
  // out of reach of both.
  entry: { x: 740, y: 660 },
  // Between doors a and b, clear of both, of where she lands back from either
  // (door x, y + 90), and of the gift's spots.
  helper: { x: 385, y: 520 },
  /** The gift's two spots (item 207): its word on one, another word on the other. */
  gifts: [{ x: 620, y: 550 }, { x: 860, y: 550 }],
  doors: {
    a: { x: 250, y: 400 },
    b: { x: 520, y: 400 },
    counter: { x: 820, y: 400 },
    front: { x: 1130, y: 430 },
  },
} as const;
