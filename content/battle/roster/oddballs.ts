/** Roster characters, in ROSTER order (./index.ts): Scar the tiny robot, Moriarty, Bavmorda, Bluerilla, Meryl, Kronos and Santa. */

import type { CharacterSpec } from '../types.js';
import { ab, ult } from './abilities.js';

export const ODDBALLS: CharacterSpec[] = [
  {
    // Redesigned by items 028 and 030 (Matt): a cool, tiny robot, a little
    // shorter than Julia (size 0.9, good and evil), gold and black with a cyan
    // visor and a glowing orange core; evil is the same little mech in red and
    // black, hunched and scowling. His kit is a small, plucky mech's: blaster,
    // rocket hop and punch, a shield, and a core-blast ultimate.
    id: 'scar',
    description: 'A tiny, plucky gold robot with an arm blaster, rocket hops, a gold shield and a big core blast.',
    arena: 'factory',
    // Item 199: as the villain, he switches the factory's lights off.
    fight: 'lights_out',
    good: {
      displayName: 'Scar', trail: { tint: [0xffc233, 0x3ae0ff], shape: 'square' }, look: 'a tiny, cool little robot, shorter than a four-year-old: a chunky mini mech in shiny gold armour with black joints, a big round gold helmet with two little fins, round gold shoulder pads, a wide glowing cyan visor showing happy curved eyes, with a little scratch across one corner, a round glowing orange power core in the middle of his chest, short sturdy legs with big gold boots, his right arm a small blaster cannon and little rocket jets on his back, standing tall and proud with a brave, cheerful look',
      palette: [0xffc233, 0x3ae0ff], glyph: '🤖', style: 'dodge', speed: 210, size: 0.9, hp: 110,
      abilities: [
        ab('arm_blaster', 'Arm Blaster', 'bolt', 2.2, 0x3ae0ff, 1, { count: 3, words: ['zap', 'pop', 'hot'] }),
        ab('rocket_hop', 'Rocket Boost', 'slam', 6, 0xff9a3c, 2, { words: ['hop', 'jet', 'bam'] }),
        ab('rocket_punch', 'Rocket Punch', 'dash', 4, 0xff6a3a, 2, { words: ['pow', 'run'] }),
        ab('gold_shield', 'Gold Shield', 'shield', 10, 0xffc233, 1, { duration: 4, words: ['big', 'fix'] }),
      ],
      ultimate: ult('core_blast', 'Core Cannon', 'beam',0xff9a3c, 3, { color2: 0xffd23f }),
      taunts: [
        { key: 'mighty', text: 'Small but mighty!' },
        { key: 'rocket', text: 'Rocket boots, go!' },
        { key: 'shields', text: 'Shields up!' },
        { key: 'core', text: 'My core is charging up!' },
        { key: 'beep', text: 'Beep boop, hello, friend!' },
        { key: 'gold', text: 'Gold robot power!' },
      ],
    },
    evil: {
      displayName: 'Evil Scar', trail: { tint: [0xff0054, 0xffcc33], shape: 'square' }, look: 'the same tiny robot gone bad, shorter than a four-year-old: a chunky mini mech in black armour with crimson trim and red joints, a big round black helmet with two little exhaust stacks, a glowing red visor narrowed into a scowl, a hot red power core pulsing in his chest, hunched forward with his blaster arm thrust out and his other fist clenched, smoke puffing from his exhausts; small but cross',
      palette: [0x2b2d42, 0xff0054], glyph: '🦾', style: 'march', speed: 150, size: 0.9, hp: 150,
      abilities: [
        ab('red_blaster', 'Red Blaster', 'bolt', 2.2, 0xff0054, 1, { count: 3 }),
        ab('rocket_stomp', 'Rocket Smash', 'slam', 6, 0xff3355, 2),
        ab('drone_swarm', 'Drone Swarm', 'summon', 10, 0x9aa6b8, 2, { minion: 'drone', count: 4 }),
        ab('spike_shield', 'Spike Shield', 'shield', 10, 0xff0054, 1, { duration: 4 }),
      ],
      ultimate: ult('core_overload', 'Robot Rampage', 'wave',0xff0054, 3, { color2: 0xffcc33 }),
      taunts: [
        { key: 'tiny', text: 'Tiny but terrible!' },
        { key: 'target', text: 'Target locked!' },
        { key: 'resist', text: 'You will never win!' },
        { key: 'core', text: 'My core is full of power!' },
        { key: 'stomp', text: 'Here come my rockets!' },
        { key: 'robot', text: 'Robots rule!' },
      ],
    },
    reformed: {
      sorry: [
        { key: 'mess', text: 'Beep boop, sorry about the mess!' },
        { key: 'good', text: 'Beep, sorry, Scar is good now.' },
        { key: 'lights', text: "Sorry, I'll switch the lights back on." },
      ],
      ending: [
        { key: 'friend', text: 'My robot friend mode is switched on!' },
        { key: 'parties', text: 'Beep boop, I love parties!' },
        { key: 'dance', text: "Let's do a happy robot dance!" },
      ],
    },
    counter: {
      id: 'glitch_bug', name: 'Glitch Bug', glyph: '🐞', look: 'a cute round red ladybird with black spots that crawls inside robots and switches them off',
      how: 'shutdown', word: 'bug',
    },
    house: {
      threat: 'his robots want to switch off every light',
      tint: 0xff0054,
      decals: [
        { id: 'scar_bolt', glyph: '🔩', look: 'scattered nuts and bolts', count: 3 },
        { id: 'scar_drone', glyph: '🛸', look: 'a little red-eyed drone hovering', count: 1 },
      ],
      fx: 'sparkle',
    },
  },
  {
    id: 'moriarty',
    description: 'A trickster who makes clones of himself, teleports, and leaves card traps everywhere.',
    arena: 'city',
    // Item 115: as the villain, a magic show: the free-for-all, so his copies and traps roam.
    fight: 'magic_show',
    good: {
      displayName: 'Moriarty', trail: { tint: [0xf4a261, 0x95d5b2], shape: 'square' }, look: 'a lanky magician in a green suit and top hat, shuffling glowing cards, winking',
      // Hunt 7, M35 (Matt): 1.3, as Ozymandias: a grown-up magician beside Dad, not her height.
      palette: [0x2d6a4f, 0xf4a261], glyph: '🎩', style: 'blink', speed: 200, size: 1.3, hp: 100,
      abilities: [
        ab('card_throw', 'Card Throw', 'bolt', 2.0, 0xf4a261, 1, { count: 4, glyph: '🃏', words: ['zip', 'top'] }),
        ab('decoys', 'Copycats', 'clones', 10, 0x2d6a4f, 2, { count: 3, words: ['pop', 'fog'] }),
        ab('trick_trap', 'Card Trick', 'trap', 8, 0xf4a261, 2, { count: 3, words: ['net', 'web'] }),
        ab('ta_da', 'Vanishing Trick', 'teleport', 5, 0x95d5b2, 2, { words: ['vanish', 'hop', 'run'] }),
      ],
      ultimate: ult('grand_finale', 'Grand Finale', 'rain',0xf4a261, 3, { count: 30, glyph: '🃏', color2: 0x95d5b2 }),
      taunts: [
        { key: 'trick', text: 'Pick a card!' },
        { key: 'where', text: 'Where did I go?' },
        { key: 'magic', text: 'Want to see a magic trick?' },
        { key: 'which', text: 'Which one is me?' },
        { key: 'sleeve', text: 'What is up my sleeve?' },
        { key: 'cards', text: 'I have so many cards!' },
        // Item 114: as an ally a playful puzzle-loving gentleman.
        { key: 'riddle', text: 'Here is a riddle for you!' },
        { key: 'gadget', text: 'Tick, tock, my clockwork gadgets!' },
      ],
    },
    evil: {
      displayName: 'Evil Moriarty', trail: { tint: [0x9d4edd, 0xffffff], shape: 'square' }, look: 'a sly trickster in a black coat and top hat, a grin full of secrets, cards floating around him',
      palette: [0x1b1b2f, 0x9d4edd], glyph: '🃏', style: 'blink', speed: 220, size: 1, hp: 150,
      abilities: [
        ab('clone_army', 'Clone Army', 'clones', 8, 0x9d4edd, 2, { count: 4 }),
        ab('card_traps', 'Card Traps', 'trap', 7, 0x9d4edd, 2, { count: 4 }),
        ab('vanish', 'Vanish', 'teleport', 4, 0x9d4edd, 2),
        ab('cards', 'Card Soldiers', 'summon', 11, 0xd02040, 2, { minion: 'card_soldier', count: 4 }),
      ],
      ultimate: ult('hall_of_mirrors', 'Mirror Maze', 'clones',0x9d4edd, 3, { count: 8, color2: 0x1b1b2f }),
      taunts: [
        // Item 115: silly, not scary ("Watch your step!" was a little ominous).
        { key: 'fooled', text: 'Fooled you! That one was a copy!', say: 'Fooled you, that one was a copy!' },
        { key: 'which', text: 'Which one is the real me?' },
        { key: 'riddle', text: 'Riddle me this, riddle me that!' },
        { key: 'clever', text: "I'm too clever for you!" },
        { key: 'puzzle', text: 'Try to solve my puzzle!' },
        { key: 'smoke', text: "Now you see me, now you don't!" },
      ],
    },
    reformed: {
      sorry: [
        { key: 'tricks', text: 'Sorry for all the tricks!' },
        { key: 'sneaky', text: 'Sorry, no more sneaky tricks.' },
        { key: 'puzzle', text: 'Sorry I was such a puzzle!' },
      ],
      ending: [
        { key: 'mystery', text: "Next time, let's solve a mystery together!" },
        { key: 'idea', text: "I have a clever idea, let's play!" },
        { key: 'best', text: 'This is the best mystery ever!' },
      ],
    },
    counter: {
      id: 'truth_map', name: 'Truth Map', glyph: '🗺️', look: 'a glowing treasure map on old parchment with a dotted path and a red X that shows where every trick is hiding',
      how: 'reveal', word: 'map',
    },
    house: {
      // Item 115: tricks and riddles, and a foggy blue-grey (was 0x9d4edd, Evil Tiamat's purple).
      threat: 'he wants to fill the whole house with silly tricks and riddles',
      tint: 0x5a6a9a,
      decals: [
        { id: 'moriarty_card', glyph: '🃏', look: 'playing cards left as traps', count: 4 },
        { id: 'moriarty_question', glyph: '❓', look: 'a floating question mark', count: 1 },
      ],
      fx: 'smoke',
    },
  },
  {
    id: 'bavmorda',
    description: 'A witch queen who summons waves of skeletons and polymorphs heroes into pigs.',
    arena: 'castle',
    fight: 'spell_clash',
    good: {
      displayName: 'Bavmorda', trail: { tint: [0xff8fab, 0x80ffdb], shape: 'star' }, look: 'a kindly old witch with a crooked hat full of flowers, a staff with a glowing pink gem',
      palette: [0x7b2cbf, 0x80ffdb], glyph: '🧹', style: 'hover', mount: 'broom', speed: 150, size: 1.15, hp: 100,
      abilities: [
        ab('flower_bolt', 'Flower Bolts', 'bolt', 2.2, 0xff8fab, 1, { count: 3, glyph: '🌸', words: ['pop', 'zip'] }),
        ab('piggy_spell', 'Piggy Spell', 'polymorph', 9, 0xff9ad5, 2, { status: 'pig', duration: 3, words: ['zap', 'pig'] }),
        ab('broom_dash', 'Broom Dash', 'dash', 5, 0x80ffdb, 2, { words: ['zip', 'jet', 'run'] }),
        ab('potion', 'Healing Potion', 'heal', 10, 0x80ffdb, 1, { words: ['hug', 'fix'] }),
      ],
      ultimate: ult('garden', 'Magic Garden', 'rain',0xff8fab, 3, { count: 30, glyph: '🌸', color2: 0x80ffdb }),
      taunts: [
        { key: 'brew', text: 'Bubble, bubble, in my cauldron!' },
        { key: 'pig', text: 'Into a piggy you go!' },
        { key: 'broom', text: 'Zoom on my broom!' },
        { key: 'magic', text: "Here's a little magic!" },
        { key: 'flowers', text: 'I have flowers for you!' },
        { key: 'ride', text: 'Hop on my broom!' },
      ],
    },
    evil: {
      displayName: 'Evil Bavmorda', trail: { tint: [0x39ff14, 0x240046], shape: 'smoke' }, look: 'a tall dark witch queen with a horned crown, a black staff with a green flame, skeletons at her feet',
      palette: [0x240046, 0x39ff14], glyph: '🧙‍♀️', style: 'hover', mount: 'broom', speed: 140, size: 1.2, hp: 190,
      abilities: [
        ab('skeleton_wave', 'Skeleton Army', 'summon', 8, 0xf2f0e6, 2, { minion: 'skeleton', count: 5 }),
        ab('pig_curse', 'Pig Curse', 'polymorph', 7, 0x39ff14, 2, { status: 'pig', duration: 3.5 }),
        ab('dark_bolts', 'Dark Bolts', 'bolt', 2.4, 0x39ff14, 2, { count: 3, homing: true }),
      ],
      ultimate: ult('all_pigs', 'Piggy Polymorph', 'polymorph',0x39ff14, 3, { status: 'pig', duration: 6, count: 6 }),
      taunts: [
        { key: 'pigs', text: 'You will all be pigs!' },
        { key: 'rise', text: 'Rise, my skeletons!' },
        { key: 'kneel', text: 'Bow down to me!', say: 'Bough down to me!' },
        { key: 'cackle', text: 'You cannot stop my magic, little hero!' },
        { key: 'cauldron', text: 'Into my cauldron you go!' },
        { key: 'piglets', text: 'Off you go, little piglets!' },
      ],
    },
    reformed: {
      sorry: [
        { key: 'piggy', text: 'Sorry, no more piggy spells, I promise!' },
        { key: 'back', text: "Sorry, I'll turn everybody back." },
        { key: 'witchy', text: 'Sorry I was so witchy!' },
      ],
      ending: [
        { key: 'potion', text: 'Can I brew you a happy potion?' },
        { key: 'soup', text: 'I made cauldron soup for everybody, and it is yummy!' },
        { key: 'dance', text: "Let's dance around the cauldron!" },
      ],
    },
    counter: {
      id: 'bounce_cap', name: 'Bounce Cap', glyph: '🧢', look: 'a shiny blue baseball cap with a curved peak that bounces any spell straight back',
      how: 'reflect', word: 'cap',
    },
    house: {
      threat: 'she wants to turn everybody into piggies',
      tint: 0x39ff14,
      decals: [
        { id: 'bavmorda_bone', shows: ['bone'], glyph: '🦴', look: 'skeleton bones', count: 3 },
        { id: 'bavmorda_potion', glyph: '🧪', look: 'a bubbling green potion', count: 1 },
      ],
      fx: 'smoke',
    },
  },
  {
    id: 'rilla',
    // Item 113 (Matt): the good side is Bluerilla, Julia's plush gorilla come
    // to life, a big kind living gorilla (Matt's pick from item 110's round,
    // brief 110_bluerilla_furry). The villain stays EvilRilla, the robot, and
    // is RILLA by his bare name (`bareName`). Item 208: both sides are in the draw.
    description: 'Bluerilla, Julia\'s big blue plush gorilla come to life: as a friend all bananas and big furry hugs. As a villain he is EvilRilla, a gorilla robot all rocket fists and an appetite for cars.',
    arena: 'street',
    // Item 208: he chases Dada Jason's car through the city.
    fight: 'car_chase',
    good: {
      // Item 138 (Matt): said "blue-rilla" (edge-tts read it wrong), in every line that says it (compose.ts `respell`).
      displayName: 'Bluerilla', sayName: 'Blue-rilla', trail: { tint: [0xffe14a, 0x2a4aa8], shape: 'square' }, look: 'a big, gentle cartoon gorilla modelled on a plush toy, a kind, huggable giant: shaggy deep navy-blue fur all over, a large pale-blue face with a big friendly rounded muzzle and a happy smile, small dark kind eyes, a big round pale-blue chest and belly patch, very long navy arms with big pale-blue hands, and pale-blue feet, round and chunky like the toy, all soft curves, NOT a robot: no armour, no metal, no glowing eyes, waving hello with one big hand',
      palette: [0x1f3a8a, 0xa8d0ff], glyph: '🦍', style: 'stomp', speed: 110, size: 1.4, hp: 160,
      abilities: [
        ab('banana_toss', 'Banana Toss', 'bolt', 2.4, 0xffe14a, 1, { count: 3, glyph: '🍌', words: ['pop', 'top'] }),
        ab('vine_swing', 'Vine Swing', 'dash', 4, 0x3a9a4a, 2, { shout: true, words: ['jump', 'run'] }),
        ab('chest_drum', 'Gorilla Thump', 'slam', 6, 0x8a6a4a, 3, { shout: true, words: ['bam', 'big'] }),
        ab('gorilla_hug', 'Gorilla Hug', 'heal', 10, 0xffe14a, 1, { words: ['hug', 'tug'] }),
      ],
      ultimate: ult('banana_bonanza', 'Banana Bonanza', 'rain',0xffe14a, 3, { count: 32, glyph: '🍌', color2: 0x2a4aa8 }),
      taunts: [
        { key: 'hugs', text: 'Hugs for everyone!' },
        { key: 'bananas', text: 'Here come the bananas!' },
        { key: 'gentle', text: 'I am a gentle giant!' },
        { key: 'power', text: 'Gorilla power!' },
        { key: 'fluffy', text: 'Soft and fluffy, and super strong!' },
        { key: 'snack', text: 'Who wants a banana?' },
        { key: 'stomp', text: 'Watch my giant feet!' },
      ],
    },
    evil: {
      displayName: 'EvilRilla', bareName: 'Rilla', trail: { tint: [0xff3a1a, 0x3a2a1a], shape: 'smoke' }, look: 'a giant, menacing-but-silly gorilla robot with chrome and red armour plates, huge rocket fists, glowing red eyes and a bandolier of banana peels across the chest',
      palette: [0x3a2a1a, 0xff3a1a], glyph: '🤖', style: 'stomp', speed: 70, size: 1.95, hp: 230,
      abilities: [
        ab('rocket_fists', 'Rocket Fists', 'bolt', 3, 0xff3a1a, 2, { count: 2, glyph: '🚀', homing: true }),
        ab('chest_shock', 'Thunder Thump', 'slam', 6, 0xff3a1a, 3),
        ab('peel_traps', 'Banana Peels', 'trap', 8, 0xffe14a, 2, { count: 3, glyph: '🍌' }),
        ab('car_crunch', 'Car Crunch', 'dash', 7, 0x3a2a1a, 3),
      ],
      ultimate: ult('mega_chest_drum', 'Gorilla Smash', 'wave',0xff3a1a, 3, { color2: 0x3a2a1a }),
      taunts: [
        { key: 'hungry', text: 'I am so hungry!' },
        { key: 'crunch', text: 'Crunch, crunch, crunch!' },
        { key: 'peels', text: 'Watch out for banana peels!' },
        { key: 'fists', text: 'Rocket fists, go!' },
        { key: 'drum', text: 'Hear me thump and roar!' },
        { key: 'cars', text: 'Cars are yummy!' },
      ],
    },
    reformed: {
      sorry: [
        { key: 'banana', text: 'Sorry, do you want a banana?' },
        { key: 'car', text: 'Sorry, Bluerilla will not eat the car.' },
        { key: 'hungry', text: 'Sorry, so sorry, I was hungry!' },
      ],
      ending: [
        { key: 'hugs', text: 'I have gorilla hugs for everybody!' },
        { key: 'bananas', text: 'Bananas for the whole team!' },
        { key: 'happy', text: 'Bluerilla is happy now!' },
      ],
    },
    counter: {
      // Item 208: was the Wind-up Mice, which never came up (MICE is not decodable).
      id: 'windup_rat', name: 'Wind-up Rat', sayName: 'Whined-up Rat', glyph: '🐀', look: 'one funny clockwork toy rat with a big golden wind-up key in its back, round pink ears, a long curly pink tail and little wheels for feet, zooming along and squeaking',
      how: 'scare', word: 'rat',
    },
    house: {
      threat: "he's going to eat Dada Jason's car",
      tint: 0x8a6a4a,
      decals: [
        { id: 'rilla_footprint', shows: ['foot'], glyph: '👣', look: 'giant gorilla footprints', count: 4 },
        { id: 'rilla_crack', glyph: '💥', look: 'a cracked window', count: 1 },
        { id: 'rilla_banana', glyph: '🍌', look: 'banana peels', count: 3 },
      ],
      fx: 'quake',
    },
  },
  {
    // Item 172 (Matt's picks from item 171's `ember_lark` round; Ember Lark until
    // item 175, which is why her `picks/` folder has that name): rides her giant
    // golden fox everywhere she fights, so her picture is the rider and the
    // mount together, drawn big (`box`, size 1.7) so she is not a third of a
    // normal sprite. Her on-foot pick (`onFoot`) stands in where a rider will not
    // fit: pick cards, the title's parade, the little meter icons, her face card.
    id: 'meryl',
    description: 'A brave young archer who rides a giant golden fox, firing glowing magic arrows that spell letters over her head.',
    arena: 'meadow',
    // Item 199: as the villain, an archery contest.
    fight: 'archery_contest',
    onFoot: 'Meryl, a brave young archer heroine: short coral-orange hair in one big round puff on top of her head, a layered mint and emerald robe with a short cape and white-gold stars along the hem, a curved bow of green living wood drawn, aiming to the right, a quiver of arrows with tips of many colors',
    good: {
      displayName: 'Meryl',
      trail: { tint: [0xff5a1f, 0xffd23f, 0x3ae0d0], shape: 'star' },
      look: 'a brave young archer heroine of about ten with coral-orange hair in one big round puff, in a knee-length emerald ranger robe with glowing turquoise vine trim and a gold belt, a quiver of many-coloured arrows on her back, riding a giant friendly golden fox as big as a horse that runs towards the right, twisting in the saddle with her bow drawn',
      palette: [0x1f8a4c, 0xffb703], glyph: '🏹', style: 'dodge', speed: 230, size: 1.7, hp: 120,
      box: { w: 300, h: 375 },
      // The arrow's tip in her picture: from the picture's bottom middle, as shares of its width and height.
      muzzle: { x: 0.47, y: 0.8 },
      abilities: [
        ab('ember_arrows', 'Ember Arrows', 'bolt', 2.6, 0xff5a1f, 1, { count: 3, art: 'prop_arrow_flame', pointed: true, letters: true, color2: 0xffd23f, words: ['zap', 'pop', 'blast'] }),
        ab('sky_arrows', 'Sky Arrows', 'bolt', 4.5, 0x3ae0d0, 2, { count: 2, art: 'prop_arrow_sky', pointed: true, letters: true, homing: true, color2: 0xffffff, words: ['dot', 'flip'] }),
        ab('golden_leap', 'Golden Leap', 'dash', 6, 0xffb703, 2, { color2: 0xff7b00, words: ['run', 'jump', 'hop'] }),
        ab('arrow_shower', 'Arrow Shower', 'rain', 11, 0xffd23f, 2, { count: 14, art: 'prop_arrow_gold', pointed: true, color2: 0xff5a1f, words: ['drip', 'kick'] }),
      ],
      ultimate: ult('rainbow_arrow_storm', 'Rainbow Arrow Storm', 'rain', 0xff5a1f, 3, { count: 30, art: 'prop_arrow_flame', pointed: true, color2: 0x3ae0d0 }),
      taunts: [
        { key: 'hold', text: 'Hold on tight, here we go!' },
        { key: 'aim', text: 'Ready, aim, whoosh!' },
        { key: 'faster', text: 'Faster, faster, my golden friend!' },
        { key: 'glow', text: 'Follow the glowing arrows!' },
        { key: 'write', text: 'Look up, my arrows write in the sky!' },
        { key: 'brave', text: 'Brave hearts and bright arrows!' },
      ],
    },
    evil: {
      displayName: 'Evil Meryl',
      trail: { tint: [0xff3a1a, 0x7a2bbf], shape: 'smoke' },
      look: 'the same young archer gone bad: her hair in one big round ash-grey puff with glowing red tips, a charcoal-black ranger robe with glowing ember-red vine trim, a black bow, riding a giant sly smoke-black fox with ember-red eyes and a smouldering tail that runs towards the left, twisting in the saddle with her bow drawn; cross and mischievous, not frightening',
      palette: [0x2a1a2e, 0xff3a1a], glyph: '🏹', style: 'dodge', speed: 210, size: 1.7, hp: 170,
      box: { w: 300, h: 375 },
      abilities: [
        ab('soot_arrows', 'Soot Arrows', 'bolt', 2.6, 0xff3a1a, 1, { count: 3, art: 'prop_arrow_flame', pointed: true }),
        ab('smoke_leap', 'Smoke Leap', 'dash', 6, 0x7a2bbf, 2),
        ab('sooty_shower', 'Sooty Shower', 'rain', 10, 0xff3a1a, 2, { count: 14, art: 'prop_arrow_flame', pointed: true }),
      ],
      ultimate: ult('ember_storm', 'Ember Storm', 'wave', 0xff3a1a, 3, { color2: 0x7a2bbf }),
      taunts: [
        { key: 'soot', text: 'Soot on everything!' },
        { key: 'miss', text: 'I never miss, I only tease!' },
        { key: 'quick', text: 'Too quick for you!' },
        { key: 'smoke', text: 'Here comes the smoke!' },
        { key: 'arrows', text: 'Dodge my sooty arrows!' },
        { key: 'cross', text: 'I am cross, and I am very fast!' },
      ],
    },
    reformed: {
      sorry: [
        { key: 'soot', text: 'Sorry about all the soot!' },
        { key: 'friend', text: 'Sorry, my golden friend is good again too.' },
        { key: 'cross', text: 'Sorry I was so cross!' },
      ],
      ending: [
        { key: 'ride', text: 'Who wants a ride on my golden friend?' },
        { key: 'sky', text: "Let's write happy things in the sky!" },
        { key: 'arrows', text: 'My arrows are all party sparkles now!' },
      ],
    },
    counter: {
      id: 'calm_bell', name: 'Calm Bell', glyph: '🔔', look: 'a round shiny gold bell with a soft ring that makes everybody feel calm and sleepy',
      how: 'calm', word: 'bell',
    },
    house: {
      threat: 'she wants to cover the whole house in soot',
      tint: 0xff5a1f,
      decals: [
        { id: 'meryl_arrow', glyph: '🏹', look: 'a sooty arrow stuck in a cushion, a silly one with a rubber sucker tip', count: 3 },
        { id: 'meryl_soot', glyph: '💨', look: 'a smudgy black soot pawprint', count: 3 },
      ],
      fx: 'embers',
    },
  },
  {
    // Item 195 (Matt): mostly a huge, looming, imposing titan, with time as his
    // trim: hourglasses, gears, clock faces, slowing and freezing time. Kid-safe:
    // his threat is a house where time stands still, nothing of the myth's.
    id: 'kronos',
    description: 'A towering titan of time who freezes moments, hurls hourglasses and sends little alarm clocks marching.',
    arena: 'clocktower',
    // As the villain, a showdown in his clock tower: the brawl's staging, his own banners and lines.
    fight: 'titan_showdown',
    good: {
      displayName: 'Kronos',
      trail: { tint: [0xffd23f, 0x7ad8ff], shape: 'star' },
      look: 'a huge, gentle giant titan, twice as tall as a grown-up and broad as a doorway, with warm bronze skin, a long flowing beard and hair of shimmering golden sand, kind glowing sky-blue eyes, a crown of slowly turning golden gears, a sky-blue and gold robe with a big friendly clock face on the chest, holding a tall golden hourglass in one big hand, standing tall and smiling; a mighty, kindly time-keeper',
      palette: [0x3a7ad8, 0xffd23f], glyph: '⏳', style: 'stomp', speed: 120, size: 1.8, hp: 200,
      abilities: [
        ab('hourglass_toss', 'Hourglass Toss', 'bolt', 2.4, 0xffd23f, 1, { count: 3, glyph: '⏳', words: ['zip', 'pop'] }),
        ab('titan_leap', 'Titan Leap', 'slam', 6, 0xffb703, 3, { words: ['jump', 'big', 'bam'] }),
        ab('gear_spin', 'Gear Spin', 'spin', 5, 0xffd23f, 2, { words: ['spin', 'twist'] }),
        ab('slow_motion', 'Slow Motion', 'freeze', 9, 0x7ad8ff, 2, { status: 'freeze', duration: 2.5, words: ['nap', 'hum'] }),
        ab('rewind', 'Rewind', 'heal', 10, 0x7ad8ff, 1, { words: ['fix', 'hug'] }),
      ],
      ultimate: ult('golden_hour', 'Golden Hour', 'beam', 0xffd23f, 3, { color2: 0x7ad8ff }),
      taunts: [
        { key: 'gentle', text: 'I am big, but I am gentle!' },
        { key: 'time', text: 'Right on time!' },
        { key: 'gears', text: 'Turn, little gears, turn!' },
        { key: 'steady', text: 'Nice and slow, nice and steady.' },
        { key: 'tall', text: 'I can see over the rooftops!' },
        { key: 'help', text: 'Tick, tock, time to help!' },
      ],
    },
    evil: {
      displayName: 'Evil Kronos',
      trail: { tint: [0xffb703, 0x5a3a8a], shape: 'smoke' },
      look: 'a towering, hulking titan of stone and bronze, far taller than a grown-up and broad as a doorway, looming forward over everything, with a long flowing beard of drifting golden sand, glowing amber eyes under a heavy stern brow, a crown of jagged turning brass gears, a great cracked clock face set in his chest with its hands spinning backwards, a dark purple cloak, one huge fist gripping a giant hourglass; mighty and imposing, scowling, but a cartoon for a small child, never frightening',
      // A giant in battle (size 2+, as Evil Tiamat): he looms over the whole fight.
      palette: [0x3a2a4a, 0xffb703], glyph: '⏳', style: 'stomp', speed: 45, size: 2.4, hp: 260,
      abilities: [
        ab('titan_quake', 'Titan Quake', 'slam', 6, 0x8a6a4a, 3),
        ab('hourglass_hail', 'Hourglass Hail', 'rain', 8, 0xffb703, 2, { count: 14, glyph: '⏳' }),
        ab('time_freeze', 'Time Freeze', 'freeze', 8, 0x7ad8ff, 2, { status: 'freeze', duration: 3 }),
        ab('gear_storm', 'Gear Storm', 'orbit', 9, 0xffb703, 2, { count: 6, glyph: '⚙️', duration: 1.6, color2: 0x8a6a4a }),
        ab('ticktock_march', 'Ticktock March', 'summon', 11, 0xe63946, 2, { minion: 'ticktock', count: 4 }),
      ],
      ultimate: ult('frozen_hour', 'Frozen Hour', 'wave', 0xffb703, 3, { color2: 0x3a2a4a, status: 'freeze' }),
      taunts: [
        { key: 'slow', text: 'Tick, tock, too slow!' },
        { key: 'still', text: 'Stand still, little heroes!' },
        { key: 'biggest', text: 'I am the biggest titan of all!' },
        { key: 'hour', text: 'Every hour is my hour!' },
        { key: 'backwards', text: 'Backwards, backwards, round you go!' },
        { key: 'wait', text: 'Wait for it, wait for it!' },
      ],
    },
    reformed: {
      sorry: [
        { key: 'still', text: 'Sorry I made time stand still!' },
        { key: 'loud', text: 'Sorry, my giant feet were too loud.' },
        { key: 'grumpy', text: 'Sorry, I was a grumpy old titan.' },
      ],
      ending: [
        { key: 'dance', text: 'Who wants to do a slow motion dance?' },
        { key: 'party', text: "Let's make this party last all day!" },
        { key: 'carry', text: 'Climb up, I can carry everybody!' },
      ],
    },
    counter: {
      id: 'clockwork_key', name: 'Clockwork Key', glyph: '🔑', look: 'a big shiny gold wind-up key with a heart-shaped handle, the kind that winds every clock back to the right time',
      how: 'restore', word: 'key',
    },
    house: {
      threat: 'he wants to make time stand still in the whole house',
      tint: 0xc8a050,
      decals: [
        { id: 'kronos_gear', glyph: '⚙️', look: 'big brass gears scattered on the floor', count: 3 },
        { id: 'kronos_hourglass', glyph: '⏳', look: 'a little tipped-over hourglass with golden sand spilling out', count: 3 },
        { id: 'kronos_clock', shows: ['clock'], glyph: '🕰️', look: 'a crooked wall clock with its hands running backwards', count: 1 },
      ],
      fx: 'sand',
    },
  },
  {
    // Item 223 (Matt, Christmas Day): the real, jolly Santa Claus, in an original storybook look. An ally
    // only: he has no evil side. He fights from his flying sleigh and walks the rooms on foot.
    id: 'santa',
    description: 'The real, jolly Santa Claus, who flies in on his sleigh with his reindeer, tosses gifts from his sack and pops down chimneys.',
    good: {
      displayName: 'Santa',
      trail: { tint: [0xffffff, 0xffd23f, 0xff5a5a], shape: 'star' },
      look: 'the real, jolly Santa Claus as a storybook grandfather: a big round merry old man with rosy apple cheeks, kind twinkling blue eyes, small round gold spectacles and a huge fluffy curly white beard, in a long warm cranberry-red coat with thick cream fleece trim and big gold star-shaped buttons, a wide brown belt with a round gold buckle, a floppy cranberry-red hat with cream fleece and a little round gold bell on its tip, cream mittens and chunky brown boots, a bulging patched brown sack of wrapped presents over one shoulder, waving hello with his other hand, laughing kindly; nothing green anywhere',
      palette: [0xc81d3a, 0xffd23f], glyph: '🎅', style: 'fly', mount: 'sleigh', speed: 190, size: 1.35, hp: 150,
      abilities: [
        ab('gift_toss', 'Gift Toss', 'bolt', 2.4, 0xff5a5a, 1, { count: 3, art: 'prop_present', upright: true, color2: 0xffd23f, words: ['pop', 'throw', 'zip'] }),
        ab('chimney_pop', 'Chimney Pop', 'teleport', 6, 0xffd23f, 2, { shout: true, color2: 0xffffff, words: ['hop', 'plop', 'hide'] }),
        ab('reindeer_dash', 'Reindeer Dash', 'summon', 10, 0xffd23f, 2, { minion: 'reindeer', count: 3, words: ['run', 'dash', 'fly', 'jump'] }),
        ab('cookies_and_milk', 'Cookies and Milk', 'heal', 10, 0xfff1c0, 1, { words: ['yum', 'hug', 'eat'] }),
      ],
      ultimate: ult('merry_christmas', 'Merry Christmas', 'rain', 0xff5a5a, 3, { count: 30, art: 'prop_present', upright: true, color2: 0xffd23f }),
      taunts: [
        { key: 'delivery', text: 'Special delivery!' },
        { key: 'nice', text: 'You are on my nice list!' },
        { key: 'jingle', text: 'Jingle, jingle, here I come!' },
        { key: 'reindeer', text: 'Up, up and away, my reindeer!' },
        { key: 'chimney', text: 'Down the chimney I go!' },
        { key: 'cookie', text: 'Did somebody say cookies?' },
        { key: 'pole', text: 'All the way from the North Pole!' },
      ],
    },
  },
];
