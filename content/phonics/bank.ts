/**
 * The word bank (item 037): every word she reads, one list, each tagged with
 * what it teaches. Key words, the battle's move pads, the ally's gift word,
 * the counter, the warm-up's pictures and the word machine's families all
 * draw from here, through one weighting (src/rules/bank.ts).
 *
 * A word's phonics tags are derived from its spelling, never typed by hand:
 *
 * - `units`: its sound units, the letters with SH CH TH CK NG QU kept
 *   together, and a doubled letter (EGG, BELL) as one (the hint sounds a
 *   unit, never a lone letter of one);
 * - `level`: 1 = CVC (CAT), 2 = a consonant blend (FROG, JUMP), 3 = a digraph
 *   (SHIP, DUCK; a word with both is 3);
 * - `vowel`: its short vowel; `onset` the sound units before it (`fr`, `sh`,
 *   or `` for ANT); `rime` the rest (`og`).
 *
 * `role` is what the word can be (and `odd`, item 040, marks a picture a
 * four-year-old would not know: such a word is never a picture to match): a `thing` with a clear picture (a room's
 * object, a key word, the counter, a warm-up picture, a fetched battle item),
 * an `action` with a clear battle effect (a move pad, the ally's gift), or
 * `both` (NET flung, or fetched).
 *
 * Every word has a picture, `pic_<word>` (content/art/assets.ts; the prompt is
 * PICTURES in content/art/prompts.ts), a `word_<word>` line, and a battle
 * effect (content/phonics/effects.ts). An action also has its "Use X!" line per
 * narrator. `glyph` is the placeholder card's emoji until real art lands (none
 * where Windows 10's emoji font lacks one: a generic stand-in). `say` is a
 * respelling for edge-tts where it misreads the word.
 *
 * Coverage (item 056, `COVERAGE` below; README, "The word bank's coverage
 * rule"). Counting familiar pictured words only (THINGS), the bank keeps:
 *
 * - 3 per first sound, every letter sound and digraph (QU as Q), or the lower
 *   target COVERAGE.first gives with its reason: I O U have 1 and A Z 2,
 *   through words with sounds she has not been taught (item 058: IGLOO,
 *   OCTOPUS, UMBRELLA, APPLE, ZOO, ZEBRA); E Y TH Q have 2 (QUEEN live
 *   again, item 178); X 1 (X-RAY, live: item 182's letter-name exception); voiced TH none;
 * - a last sound: 3 for B D G K L M N P S T X CK NG, fewer for SH F Z CH TH;
 * - 8 per short vowel; 2 pictures per word-machine family, the listed
 *   families staying families;
 * - the Stretchy Bridge: 3 early words (levels 1-2, short vowel) per first
 *   sound it lists (COVERAGE.bridgeStarts), so its far bank can show two that
 *   start alike and differ later;
 * - long vowels: E 3, O A I 2 each, U has UNICORN (item 188, live since item 189), no target.
 *
 * tests/unit/coverage.test.ts fails on any row under target; `npm run
 * bank:audit` prints the table, and writes docs/words.txt, the live words on one
 * page: run it after any change here. Lower a target only with its reason.
 *
 * Pure data: no Phaser, so the voice composer and the unit tests read it.
 */

import { WAITING_FOR_ART } from '../art/waiting.js';
import { isUntaught } from './letters.js';

export type Role = 'thing' | 'action' | 'both';
export type Level = 1 | 2 | 3;
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u';

export interface BankEntry {
  word: string;
  role: Role;
  glyph?: string;
  say?: string;
  /** The item that added it (unset for older words). `?words=new` and the grown-ups page's NEW read 121's and every later one's. */
  since?: '037' | '040' | '054' | '056' | '058' | '059' | '121' | '126' | '157' | '178' | '184' | '188' | '198' | '206';
  /** It sounds like a spell (ZAP, HEX, POP; not MUD or NAP): a caster's gift leans to it (item 038, `drawGift`). */
  spell?: true;
  /**
   * A typical four-year-old would not know it from its picture (item 040; no word
   * has it since item 178). It never fills a role where she matches the word to a picture
   * (a room's key word, the counter, the warm-up, the word machine): a `both`
   * word keeps its action role (pads, the gift), a `thing` drops out of play.
   */
  odd?: true;
  /**
   * A long-vowel word, spelled out by hand: each sound unit's letters and its
   * sound (a key of SOUND_BY_UNIT in content/phonics/letters.ts). The right
   * familiar picture for a first sound the bank had none of (item 043: KEY for
   * K, YOYO for Y). Item 048: it sounds out like any word, every unit (KEY is
   * K, long E on EY; YOYO is Y, long O, Y, long O). Level 1 (or 3 if `late`),
   * no short-vowel tag, never in a word family. Item 056: a spelled word with
   * one short vowel and nothing long or silent (THUMB: MB saying M) is tagged
   * like any word, vowel, level and family included.
   */
  spelled?: [letters: string, sound: string][];
  /**
   * Item 056: a long-vowel word that comes later, at level 3 with the
   * digraphs (QUEEN, GOAT, KITE), where KEY and YOYO are level 1. A silent
   * letter's sound is `` (the E of KITE): the hint lights it and says nothing.
   */
  late?: true;
}

export interface BankWord extends BankEntry {
  /** Its sound units' letters, in order: SHIP is SH I P, KEY is K EY. */
  units: string[];
  /** Each unit's sound, the SOUND_BY_UNIT key: the unit itself, except a hand-spelled word's (EY is `long_e`). */
  sounds: string[];
  level: Level;
  /** Its short vowel; null for a long-vowel word (KEY), which has none. */
  vowel: Vowel | null;
  onset: string;
  rime: string;
  /** Stored (item 127): why it is out of play (STORED_WHY). */
  stored?: string;
}

const T = (word: string, glyph?: string, extra: Partial<BankEntry> = {}): BankEntry => ({ word, role: 'thing', ...(glyph ? { glyph } : {}), ...extra });
const A = (word: string, glyph?: string, extra: Partial<BankEntry> = {}): BankEntry => ({ word, role: 'action', ...(glyph ? { glyph } : {}), ...extra });
const B = (word: string, glyph?: string, extra: Partial<BankEntry> = {}): BankEntry => ({ word, role: 'both', ...(glyph ? { glyph } : {}), ...extra });
const NEW = { since: '037' as const };
const SPELL = { spell: true as const };
const NEW_SPELL = { ...NEW, ...SPELL };
// Item 178 (Matt, 2026-11-16): the ready pool went live. Every word item 040 marked `odd`
// (YAK, VAT, JET, RAM, MOTH ...) lost the flag; the flag stays for Matt to set again.
const NEW_040 = { since: '040' as const };
const NEW_054 = { since: '054' as const };
const NEW_056 = { since: '056' as const };
/** Item 121: familiar things from her life (Stardew Valley's farm, dragons, Dad's bedtime stories, home and school). */
const NEW_121 = { since: '121' as const };
/** Item 126 (Matt's): COW, and MOM and DAD (she says Mama and Dada at home, which is fine). */
const NEW_126 = { since: '126' as const };
/** Item 157 (Matt's): links that join the Shape-Shifter's word islands (TUB-CUB-CUP, CAT-COT-POT-DOT-DOG, LIP-LID-KID). */
const NEW_157 = { since: '157' as const };
/** Item 178 (Matt's): FROST POND FANG SAND HELMET GOBLIN, CAPE CAVE FLAME SMOKE ICE, SWORD SHIELD BOW DRAGON CROWN CASTLE WIZARD (for ROBOT, a bedroom toy). */
const NEW_178 = { since: '178' as const };
/** Item 184 (Matt's ruling): ROBOT, back once a bedroom toy no longer kept its word out. */
const NEW_184 = { since: '184' as const };
/** Item 188 (Matt's): the bedroom's other toys, UNICORN TEDDY ROCKET BALL, each on a picture card of its own. */
const NEW_188 = { since: '188' as const };
/** Item 198 (Matt's, 2026-12-22): creatures, story people, things and five battle moves; each live once its picture is promoted. */
const NEW_198 = { since: '198' as const };
const LATE_198 = { ...NEW_198, late: true as const };
/** Item 206 (Matt's, 2026-12-23): 40 early-reader words, the common vowel spellings and everyday verbs; each live once its picture is promoted. */
const NEW_206 = { since: '206' as const };
const LATE_206 = { ...NEW_206, late: true as const };
/** Item 058: a familiar picture holding a sound she has not been taught (UNTAUGHT_SOUNDS): level 3, with the digraphs. */
const UNTAUGHT_058 = { since: '058' as const, late: true as const };

const ENTRIES: BankEntry[] = [
  // Level 1: CVC. The pictured words from before 037.
  T('cat', '🐱'), T('dog', '🐶'), T('fox', '🦊'), T('bug', '🐛'), T('hat', '🎩'), T('bed', '🛏️'),
  T('cup', '☕'), T('map', '🗺️'), T('bus', '🚌'), T('hen', '🐔'), T('box', '📦'), T('pen', '🖊️'),
  T('van', '🚐'), T('bat', '🦇'), T('bag', '👜'), T('can', '🥫'), T('nut', '🥜'), T('tub', '🛁'),
  T('cap', '🧢'), T('pin', '📌'), T('log'), T('mop'), T('pot'), T('rat', '🐀'), T('mug'),
  T('rug'), T('jug', '🏺'),
  // Pictured words that were move words too.
  B('sun', '☀️'), B('fan'), B('web', '🕸️'), B('net', '🥅'), B('jet', '✈️'),
  B('pig', '🐷'), B('pan', '🍳'), B('ram', '🐏'), B('top', '🌀'),
  // The move words from before 037.
  A('zap', '⚡', SPELL), A('bam', '🔨'), A('zip', '☄️', SPELL), A('hop', '🐇'), A('pop', '🎈', SPELL), A('hug', '🧸'),
  A('big', '🐘'), A('hot', '🌶️'), A('dig', '⛏️'), A('run', '👟'), A('mud', '🟤'), A('wet', '💦'),
  A('fog', '🌫️'), A('tug', '➰'), A('fix', '🔧'),
  // Item 037, level 1: short i, short e and the rare first sounds (Y, V, K, L, J, G).
  T('jam', '🍓', NEW), T('yak', '🐂', NEW), T('vat', '🍯', NEW), T('leg', '🦵', NEW), T('peg', '📎', NEW),
  T('wig', '💇', NEW), T('bib', '👶', NEW), T('fig', '🟣', NEW), T('six', '6️⃣', NEW), B('fin', '🦈', NEW),
  T('kit', '🧰', NEW), T('lip', '👄', NEW), T('cog', '⚙️', NEW), T('rod', '🎣', NEW), T('pod', '🌱', NEW),
  // HUT has no glyph: 🏠 is the journey map's home stop, which kept it out of play until item 191 (a sign's
  // glyph keeps nothing out now); a placeholder card's glyph only, so it stays without.
  T('gum', '🍬', NEW), T('bun', '🍞', NEW), T('hut', undefined, NEW), T('sub', '🐳', NEW),
  A('nap', '😴', NEW), A('wag', '🐕', NEW), A('jab', '🥊', NEW), A('red', '🔴', NEW), A('hex', '🔮', NEW_SPELL),
  A('jig', '💃', NEW), A('mix', '🥣', NEW_SPELL), A('jog', '🏃', NEW), A('bop', '🔨', NEW), B('dot', '⚫', NEW),
  A('hum', '🎵', NEW), A('yum', '😋', NEW),
  // Item 121, level 1: more links for the Shape-Shifter (HAM-JAM-HAT).
  T('ham', '🍖', NEW_121),
  // Item 126: a mom and a dad (MOM is a Shape-Shifter link, MOM-MOP).
  T('mom', '👩', NEW_126), T('dad', '🧔', NEW_126),
  // Item 157 (Matt's): the Shape-Shifter's words came in islands (DOG-LOG-LEG, NUT-NET-VET, LIP-LID) and
  // MAN was in nearly half its visits. PUP and CUB join TUB to CUP, COT joins POT to CAT, KID makes
  // LIP-LID-KID; DOT (a thing too now) joins DOG to POT, and HUT (no longer odd) NUT to HAT.
  T('pup', '🐾', NEW_157), T('cub', '🐻', NEW_157), T('cot', undefined, NEW_157), T('kid', '🧒', NEW_157),
  // Item 037, level 2: blends. Order (item 096): final s-blends (NEST, MASK) and initial l-blends (FLAG, CLAP) first, final nasal blends (JUMP, HAND) last.
  T('frog', '🐸', NEW), T('drum', '🥁', NEW), T('crab', '🦀', NEW), T('flag', '🚩', NEW), T('sled', '🛷', NEW),
  T('nest', '🥚', NEW), T('tent', '⛺', NEW), T('desk', '🗄️', NEW), T('belt', '🥋', NEW), T('vest', '🦺', NEW),
  T('plum', '🍑', NEW), T('gift', '🎁', NEW), T('lamp', '💡', NEW), T('hand', '✋', NEW), T('mask', '🎭', NEW),
  T('raft', '🛶', NEW), T('plug', '🔌', NEW), T('slug', '🐌', NEW), T('twig', '🌿', NEW), T('ant', '🐜', NEW),
  T('milk', '🥛', NEW),
  A('jump', '🦘', NEW), A('spin', '🌀', NEW_SPELL), A('swim', '🏊', NEW), A('flip', '🥞', NEW_SPELL), A('stomp', '🦖', NEW),
  A('slam', '💥', NEW), A('grab', '🦾', NEW), A('clap', '👏', NEW), A('bump', '🚗', NEW), A('snap', '🐊', NEW_SPELL),
  A('skip', '🎗️', NEW), A('twist', '🌪️', NEW_SPELL), A('melt', '🍦', NEW_SPELL), A('lift', '🏗️', NEW), A('plop', '💧', NEW),
  A('flop', '🤽', NEW), A('trap', '🧀', NEW), A('blast', '🚀', NEW_SPELL), A('drip', '🚰', NEW),
  // Item 121, level 2: an initial r-blend, then the final nasal blends last.
  T('dress', '👗', NEW_121), T('stump', '🌲', NEW_121), T('skunk', '🦡', NEW_121),
  // Item 037, level 3: digraphs, a small start.
  T('ship', '🚢', NEW), T('fish', '🐟', NEW), T('duck', '🦆', NEW), T('sock', '🧦', NEW), T('moth', '🦋', NEW),
  T('shed', '🏚️', NEW), T('chick', '🐤', NEW),
  A('chop', '🪓', NEW), A('kick', '🦶', NEW), A('rush', '💨', NEW),
  // Item 121, level 3: the farm, home and school, and the chase.
  T('sack', '💰', NEW_121), T('block', '🟦', NEW_121), T('bench', '🪑', NEW_121),
  A('chomp', '😬', NEW_121), A('dash', '🐆', NEW_121), A('swish', '🗡️', NEW_121), A('smash', '🔨', NEW_121),
  A('crash', '💥', NEW_121), A('splash', '🌊', NEW_121),
  // Item 040: familiar pictured words where the odd ones left short e, i and o,
  // first sounds V and R, the blends and the digraphs thin.
  T('vet', '🩺', NEW_040), T('chest', '🧰', NEW_040), T('bin', '🗑️', NEW_040), T('rock', '🪨', NEW_040), T('clock', '🕰️', NEW_040),
  T('stick', '🥢', NEW_040), T('brush', '🪥', NEW_040), T('truck', '🚚', NEW_040), T('bath', '🧼', NEW_040),
  T('plant', '🪴', NEW_040), T('crib', '🛌', NEW_040),
  // Item 043: the only pictured K and Y words were odd (KIT, YAK), and no familiar
  // short-vowel picture starts with either, so these two are long-vowel words,
  // spelled out by sound (item 048).
  T('key', '🔑', { spelled: [['k', 'k'], ['ey', 'long_e']] }),
  T('yoyo', '🪀', { say: 'yo-yo', spelled: [['y', 'y'], ['o', 'long_o'], ['y', 'y'], ['o', 'long_o']] }),
  // Item 054: the Stretchy Bridge's far bank needs pictures that share a word's
  // start and differ later; the sounds you can hold had almost none (MAP had
  // only MASK). MAT and MAN beside MAP, LID beside LIP, LOCK beside LOG.
  T('mat', '🟫', NEW_054), T('man', '👨', NEW_054), T('lid', '🍲', NEW_054), T('lock', '🔒', NEW_054),
  // Item 056, the coverage audit: three familiar first-sound pictures for every
  // letter sound the language allows (COVERAGE above). Short-vowel words first:
  // doubled letters (EGG, BELL), NG (KING), the -ING and -OCK families, S and T
  // pictures for the bridge.
  // Item 059: number words are big decorated numerals (a die read as DICE, not SIX).
  T('ten', '🔟', { since: '059' }),
  T('egg', '🥚', NEW_056), T('bell', '🔔', NEW_056), T('doll', '🎎', NEW_056), T('tap', '🚰', NEW_056),
  T('elf', '🧝', NEW_056), T('grass', '🌾', NEW_056), T('glass', '🥤', NEW_056), T('sink', '🧽', NEW_056),
  T('king', '🤴', NEW_056), T('ring', '💍', NEW_056), T('wing', '🦅', NEW_056), T('shell', '🐚', NEW_056),
  T('chips', '🥔', NEW_056), T('bush', '🌳', NEW_056),
  T('thumb', '👍', { ...NEW_056, spelled: [['th', 'th'], ['u', 'u'], ['mb', 'm']] }),
  T('lamb', '🐑', { ...NEW_056, spelled: [['l', 'l'], ['a', 'a'], ['mb', 'm']] }),
  A('quest', '🧭', NEW_056),
  // No glyph since item 178: 🛏️ is the bed's prop, which keeps any word drawn with it out of the keys (`notKeys`).
  T('quilt', undefined, NEW_056),
  // Long vowels: Q and K have no familiar short-vowel first-sound picture but
  // these; J G V SH TH CH get a third; CAKE KITE BIKE give long A and I a start.
  // Magic-E words have a silent E (the sound ''). Level 3,
  // `late` (Matt's default, 2026-10-20), so they come with the digraphs.
  T('queen', '👸', { ...NEW_056, late: true, spelled: [['qu', 'q'], ['ee', 'long_e'], ['n', 'n']] }),
  T('goat', '🐐', { ...NEW_056, late: true, spelled: [['g', 'g'], ['oa', 'long_o'], ['t', 't']] }),
  T('jeep', '🚙', { ...NEW_056, late: true, spelled: [['j', 'j'], ['ee', 'long_e'], ['p', 'p']] }),
  T('sheep', '🐏', { ...NEW_056, late: true, spelled: [['sh', 'sh'], ['ee', 'long_e'], ['p', 'p']] }),
  T('three', '3️⃣', { ...NEW_056, late: true, spelled: [['th', 'th'], ['r', 'r'], ['ee', 'long_e']] }),
  T('cheese', '🧀', { ...NEW_056, late: true, spelled: [['ch', 'ch'], ['ee', 'long_e'], ['s', 'z'], ['e', '']] }),
  T('kite', '🪁', { ...NEW_056, late: true, spelled: [['k', 'k'], ['i', 'long_i'], ['t', 't'], ['e', '']] }),
  T('bike', '🚲', { ...NEW_056, late: true, spelled: [['b', 'b'], ['i', 'long_i'], ['k', 'k'], ['e', '']] }),
  T('vase', '💐', { ...NEW_056, late: true, spelled: [['v', 'v'], ['a', 'long_a'], ['s', 's'], ['e', '']] }),
  T('cake', '🎂', { ...NEW_056, late: true, spelled: [['c', 'c'], ['a', 'long_a'], ['k', 'k'], ['e', '']] }),
  // Item 121: the farm's long vowels, AY as in X-RAY, a silent E as in CAKE.
  T('hay', '🌾', { ...NEW_121, late: true, spelled: [['h', 'h'], ['ay', 'long_a']] }),
  T('gate', '🚧', { ...NEW_121, late: true, spelled: [['g', 'g'], ['a', 'long_a'], ['t', 't'], ['e', '']] }),
  // EE as in SHEEP: the tree she chops on the farm.
  T('tree', '🌳', { ...NEW_121, late: true, spelled: [['t', 't'], ['r', 'r'], ['ee', 'long_e']] }),
  // Item 058, under the untaught-sounds ruling (Matt's): a familiar picture may
  // hold a sound she has not been taught (UNTAUGHT_SOUNDS in letters.ts: long
  // OO, the schwa, X said by its name, item 126's OW), spelled by hand with each unit's sound.
  // The first sounds the bank had none or one of: Z, A, I, O, U, X. Level 3
  // (`late`), on the long path (no short-vowel tag, no family, no bridge).
  T('zoo', '🎪', { ...UNTAUGHT_058, spelled: [['z', 'z'], ['oo', 'long_oo']] }),
  T('zebra', '🦓', { ...UNTAUGHT_058, spelled: [['z', 'z'], ['e', 'long_e'], ['b', 'b'], ['r', 'r'], ['a', 'schwa']] }),
  // APPLE: A, P, L, its E silent as in KITE (the L carries the "ul").
  T('apple', '🍎', { ...UNTAUGHT_058, spelled: [['a', 'a'], ['pp', 'p'], ['l', 'l'], ['e', '']] }),
  T('igloo', '🧊', { ...UNTAUGHT_058, spelled: [['i', 'i'], ['g', 'g'], ['l', 'l'], ['oo', 'long_oo']] }),
  T('octopus', '🐙', { ...UNTAUGHT_058, spelled: [['o', 'o'], ['c', 'c'], ['t', 't'], ['o', 'schwa'], ['p', 'p'], ['u', 'schwa'], ['s', 's']] }),
  T('umbrella', '☂️', { ...UNTAUGHT_058, spelled: [['u', 'u'], ['m', 'm'], ['b', 'b'], ['r', 'r'], ['e', 'e'], ['ll', 'l'], ['a', 'schwa']] }),
  // X-RAY: no familiar picture starts with X's KS sound; X-RAY says the
  // letter's name (`x_name`), and the audit counts it as X's first sound. Live (item 182, Matt):
  // the one exception to the no-letter-name law (docs/rulings.md).
  T('xray', '🦴', { ...UNTAUGHT_058, say: 'x-ray', spelled: [['x', 'x_name'], ['r', 'r'], ['ay', 'long_a']] }),
  // Item 126: COW and its OW (`ow`, a new untaught sound, as 058 added long OO for ZOO).
  T('cow', '🐄', { ...UNTAUGHT_058, since: '126', spelled: [['c', 'c'], ['ow', 'ow']] }),
  // Item 178 (Matt, 2026-11-16): more words ahead of any DIFFICULTY change. Decodable ones for
  // her shaky short O and the final blends; HELMET and GOBLIN are two short-vowel syllables,
  // spelled letter by letter and tagged by their first vowel (level 2, no family).
  T('frost', '❄️', NEW_178), T('pond', undefined, NEW_178), T('sand', '🏖️', NEW_178), T('fang', '🦷', NEW_178),
  T('helmet', '⛑️', { ...NEW_178, spelled: [['h', 'h'], ['e', 'e'], ['l', 'l'], ['m', 'm'], ['e', 'e'], ['t', 't']] }),
  T('goblin', '👺', { ...NEW_178, spelled: [['g', 'g'], ['o', 'o'], ['b', 'b'], ['l', 'l'], ['i', 'i'], ['n', 'n']] }),
  // Silent-E long vowels, `late` like CAKE and KITE. ICE's C says S (its picture was the roster's flavour art).
  T('cape', undefined, { ...NEW_178, late: true, spelled: [['c', 'c'], ['a', 'long_a'], ['p', 'p'], ['e', '']] }),
  T('cave', undefined, { ...NEW_178, late: true, spelled: [['c', 'c'], ['a', 'long_a'], ['v', 'v'], ['e', '']] }),
  // FLAME has no glyph: 🔥 is the F rune's gesture.
  T('flame', undefined, { ...NEW_178, late: true, spelled: [['f', 'f'], ['l', 'l'], ['a', 'long_a'], ['m', 'm'], ['e', '']] }),
  T('smoke', undefined, { ...NEW_178, late: true, spelled: [['s', 's'], ['m', 'm'], ['o', 'long_o'], ['k', 'k'], ['e', '']] }),
  T('ice', undefined, { ...NEW_178, late: true, spelled: [['i', 'long_i'], ['c', 's'], ['e', '']] }),
  // Cool words with sounds she has not been taught, `late` like ZEBRA and COW. SWORD's W is silent
  // and its OR a new untaught sound (`or`); BOW's OW is long O, not COW's OW; CASTLE's T is silent
  // (ST says S) and its L carries the "ul" as APPLE's does; DRAGON's O is a schwa.
  // SWORD has no glyph, as HUT (⚔️ is the journey map's battle stop; since item 191 that keeps nothing out).
  T('sword', undefined, { ...NEW_178, late: true, spelled: [['s', 's'], ['w', ''], ['or', 'or'], ['d', 'd']] }),
  T('shield', '🛡️', { ...NEW_178, late: true, spelled: [['sh', 'sh'], ['ie', 'long_e'], ['l', 'l'], ['d', 'd']] }),
  T('bow', '🏹', { ...NEW_178, late: true, say: 'boh', spelled: [['b', 'b'], ['ow', 'long_o']] }),
  T('dragon', '🐉', { ...NEW_178, late: true, spelled: [['d', 'd'], ['r', 'r'], ['a', 'a'], ['g', 'g'], ['o', 'schwa'], ['n', 'n']] }),
  T('crown', '👑', { ...NEW_178, late: true, spelled: [['c', 'c'], ['r', 'r'], ['ow', 'ow'], ['n', 'n']] }),
  T('castle', '🏰', { ...NEW_178, late: true, spelled: [['c', 'c'], ['a', 'a'], ['st', 's'], ['l', 'l'], ['e', '']] }),
  // WIZARD took ROBOT's place in item 178 (then the bedroom's toys were kept out of play); its AR is
  // the unstressed ER, a new untaught sound (`er`).
  T('wizard', '🧙', { ...NEW_178, late: true, spelled: [['w', 'w'], ['i', 'i'], ['z', 'z'], ['ar', 'er'], ['d', 'd']] }),
  // Item 184 (Matt, 2026-11-16): a bedroom toy never keeps its word out of play, so ROBOT joins too,
  // `late` like WIZARD: its first O is long, its second short (BOT). Its picture (item 183's round,
  // Matt's pick 3) is a white-and-orange robot, not the bedroom's blue wind-up toy.
  T('robot', '🤖', { ...NEW_184, late: true, spelled: [['r', 'r'], ['o', 'long_o'], ['b', 'b'], ['o', 'o'], ['t', 't']] }),
  // Item 188 (Matt, 2026-11-16): the bedroom's other toys, each on a picture card unlike the
  // bedroom's own toy. Item 189 promoted Matt's picks for ROCKET TEDDY UNICORN, and item 190 BALL's
  // redraw (`art_alts_189`, a black-and-white soccer ball), so all four are live.
  // ROCKET sounds out like HELMET (two short vowels, its E said as in HELMET); TEDDY's Y is long E,
  // so it takes KEY's long path at level 1 (DD one sound, as APPLE's PP).
  T('rocket', '🚀', { ...NEW_188, spelled: [['r', 'r'], ['o', 'o'], ['ck', 'ck'], ['e', 'e'], ['t', 't']] }),
  T('teddy', '🧸', { ...NEW_188, spelled: [['t', 't'], ['e', 'e'], ['dd', 'd'], ['y', 'long_e']] }),
  // Untaught sounds, `late`: BALL's ALL is one unit (`all`, "awl"); UNICORN's U is long (you), its
  // I short, its OR SWORD's `or`.
  T('ball', '⚽', { ...NEW_188, late: true, spelled: [['b', 'b'], ['all', 'all']] }),
  T('unicorn', '🦄', { ...NEW_188, late: true, spelled: [['u', 'long_u'], ['n', 'n'], ['i', 'i'], ['c', 'c'], ['or', 'or'], ['n', 'n']] }),
  // Item 198 (Matt, 2026-12-22): 29 longer, more exciting words. Decodable ones first: two short-vowel
  // syllables spelled out like HELMET (level 2, or 3 with a digraph), tagged by their first vowel.
  // PENGUIN's U says W; DOLPHIN's PH is F, RABBIT's BB one B, WITCH's TCH is CH.
  T('penguin', '🐧', { ...NEW_198, spelled: [['p', 'p'], ['e', 'e'], ['n', 'n'], ['g', 'g'], ['u', 'w'], ['i', 'i'], ['n', 'n']] }),
  T('dolphin', '🐬', { ...NEW_198, spelled: [['d', 'd'], ['o', 'o'], ['l', 'l'], ['ph', 'f'], ['i', 'i'], ['n', 'n']] }),
  T('rabbit', '🐰', { ...NEW_198, spelled: [['r', 'r'], ['a', 'a'], ['bb', 'b'], ['i', 'i'], ['t', 't']] }),
  T('witch', '🧹', { ...NEW_198, spelled: [['w', 'w'], ['i', 'i'], ['tch', 'ch']] }),
  T('planet', '🪐', { ...NEW_198, spelled: [['p', 'p'], ['l', 'l'], ['a', 'a'], ['n', 'n'], ['e', 'e'], ['t', 't']] }),
  T('magnet', '🧲', { ...NEW_198, spelled: [['m', 'm'], ['a', 'a'], ['g', 'g'], ['n', 'n'], ['e', 'e'], ['t', 't']] }),
  T('pumpkin', '🎃', { ...NEW_198, spelled: [['p', 'p'], ['u', 'u'], ['m', 'm'], ['p', 'p'], ['k', 'k'], ['i', 'i'], ['n', 'n']] }),
  T('trumpet', '🎺', { ...NEW_198, spelled: [['t', 't'], ['r', 'r'], ['u', 'u'], ['m', 'm'], ['p', 'p'], ['e', 'e'], ['t', 't']] }),
  T('cactus', '🌵', { ...NEW_198, spelled: [['c', 'c'], ['a', 'a'], ['c', 'c'], ['t', 't'], ['u', 'u'], ['s', 's']] }),
  // `late`: long vowels, silent letters and sounds she has not been taught. SHARK's AR (`ar`) and
  // TREASURE's S (`zh`) are new untaught sounds; TIGER, SPIDER, MONSTER and MERMAID take WIZARD's `er`;
  // DINOSAUR's AUR is SWORD's `or`; WAND's A says short O, so it takes the long path (`tag`).
  T('spider', '🕷️', { ...LATE_198, spelled: [['s', 's'], ['p', 'p'], ['i', 'long_i'], ['d', 'd'], ['er', 'er']] }),
  T('tiger', '🐯', { ...LATE_198, spelled: [['t', 't'], ['i', 'long_i'], ['g', 'g'], ['er', 'er']] }),
  T('shark', undefined, { ...LATE_198, spelled: [['sh', 'sh'], ['ar', 'ar'], ['k', 'k']] }),
  T('snake', '🐍', { ...LATE_198, spelled: [['s', 's'], ['n', 'n'], ['a', 'long_a'], ['k', 'k'], ['e', '']] }),
  T('dinosaur', '🦕', { ...LATE_198, spelled: [['d', 'd'], ['i', 'long_i'], ['n', 'n'], ['o', 'schwa'], ['s', 's'], ['aur', 'or']] }),
  T('ghost', '👻', { ...LATE_198, spelled: [['gh', 'g'], ['o', 'long_o'], ['s', 's'], ['t', 't']] }),
  T('giant', undefined, { ...LATE_198, spelled: [['g', 'j'], ['i', 'long_i'], ['a', 'schwa'], ['n', 'n'], ['t', 't']] }),
  T('pirate', undefined, { ...LATE_198, spelled: [['p', 'p'], ['i', 'long_i'], ['r', 'r'], ['a', 'schwa'], ['t', 't'], ['e', '']] }),
  T('mermaid', '🧜', { ...LATE_198, spelled: [['m', 'm'], ['er', 'er'], ['m', 'm'], ['ai', 'long_a'], ['d', 'd']] }),
  T('monster', '👾', { ...LATE_198, spelled: [['m', 'm'], ['o', 'o'], ['n', 'n'], ['s', 's'], ['t', 't'], ['er', 'er']] }),
  T('ninja', undefined, { ...LATE_198, spelled: [['n', 'n'], ['i', 'i'], ['n', 'n'], ['j', 'j'], ['a', 'schwa']] }),
  T('wand', undefined, { ...LATE_198, spelled: [['w', 'w'], ['a', 'o'], ['n', 'n'], ['d', 'd']] }),
  T('volcano', '🌋', { ...LATE_198, spelled: [['v', 'v'], ['o', 'o'], ['l', 'l'], ['c', 'c'], ['a', 'long_a'], ['n', 'n'], ['o', 'long_o']] }),
  T('tornado', '🌪️', { ...LATE_198, spelled: [['t', 't'], ['or', 'or'], ['n', 'n'], ['a', 'long_a'], ['d', 'd'], ['o', 'long_o']] }),
  T('treasure', '💎', { ...LATE_198, spelled: [['t', 't'], ['r', 'r'], ['ea', 'e'], ['s', 'zh'], ['ure', 'er']] }),
  // The battle moves.
  A('shrink', undefined, { ...NEW_198, ...SPELL }), A('crunch', '🥕', NEW_198),
  A('zigzag', undefined, { ...NEW_198, ...SPELL, spelled: [['z', 'z'], ['i', 'i'], ['g', 'g'], ['z', 'z'], ['a', 'a'], ['g', 'g']] }),
  A('vanish', undefined, { ...NEW_198, ...SPELL, spelled: [['v', 'v'], ['a', 'a'], ['n', 'n'], ['i', 'i'], ['sh', 'sh']] }),
  A('freeze', '🥶', { ...LATE_198, ...SPELL, spelled: [['f', 'f'], ['r', 'r'], ['ee', 'long_e'], ['z', 'z'], ['e', '']] }),
  // Item 206 (Matt, 2026-12-23): words for reading at school, by the vowel spelling each teaches. A shared
  // spelling is one unit with one sound (BOAT COAT GOAT, NIGHT LIGHT, SNOW GROW THROW, BOOK LOOK, HOUSE MOUSE):
  // AI, EA, OA, OW (long O), O and a silent E, IGH, long OO, short OO (`short_oo`, new; PUSH and PULL's U too),
  // OU (COW's `ow`), AR, IR (`er`), OR, OY (`oy`, new).
  T('rain', '🌧️', { ...LATE_206, spelled: [['r', 'r'], ['ai', 'long_a'], ['n', 'n']] }),
  T('train', '🚂', { ...LATE_206, spelled: [['t', 't'], ['r', 'r'], ['ai', 'long_a'], ['n', 'n']] }),
  T('leaf', '🍁', { ...LATE_206, spelled: [['l', 'l'], ['ea', 'long_e'], ['f', 'f']] }),
  T('boat', '🚤', { ...LATE_206, spelled: [['b', 'b'], ['oa', 'long_o'], ['t', 't']] }),
  T('coat', '🧥', { ...LATE_206, spelled: [['c', 'c'], ['oa', 'long_o'], ['t', 't']] }),
  T('snow', '🌨️', { ...LATE_206, spelled: [['s', 's'], ['n', 'n'], ['ow', 'long_o']] }),
  T('nose', '👃', { ...LATE_206, spelled: [['n', 'n'], ['o', 'long_o'], ['s', 'z'], ['e', '']] }),
  T('bone', '🍖', { ...LATE_206, spelled: [['b', 'b'], ['o', 'long_o'], ['n', 'n'], ['e', '']] }),
  T('night', '🌃', { ...LATE_206, spelled: [['n', 'n'], ['igh', 'long_i'], ['t', 't']] }),
  T('moon', '🌙', { ...LATE_206, spelled: [['m', 'm'], ['oo', 'long_oo'], ['n', 'n']] }),
  T('book', '📕', { ...LATE_206, spelled: [['b', 'b'], ['oo', 'short_oo'], ['k', 'k']] }),
  T('foot', '👣', { ...LATE_206, spelled: [['f', 'f'], ['oo', 'short_oo'], ['t', 't']] }),
  T('house', '🏡', { ...LATE_206, spelled: [['h', 'h'], ['ou', 'ow'], ['s', 's'], ['e', '']] }),
  T('mouse', '🐁', { ...LATE_206, spelled: [['m', 'm'], ['ou', 'ow'], ['s', 's'], ['e', '']] }),
  T('car', '🚗', { ...LATE_206, spelled: [['c', 'c'], ['ar', 'ar']] }),
  T('star', '🌟', { ...LATE_206, spelled: [['s', 's'], ['t', 't'], ['ar', 'ar']] }),
  T('bird', '🐦', { ...LATE_206, spelled: [['b', 'b'], ['ir', 'er'], ['d', 'd']] }),
  T('girl', '👧', { ...LATE_206, spelled: [['g', 'g'], ['ir', 'er'], ['l', 'l']] }),
  T('horse', '🐴', { ...LATE_206, spelled: [['h', 'h'], ['or', 'or'], ['s', 's'], ['e', '']] }),
  T('boy', '👦', { ...LATE_206, spelled: [['b', 'b'], ['oy', 'oy']] }),
  T('toy', undefined, { ...LATE_206, spelled: [['t', 't'], ['oy', 'oy']] }),
  // The battle moves: everyday verbs and the first colours.
  A('help', '🤝', NEW_206),
  A('stop', '🛑', NEW_206),
  A('fast', '🐆', NEW_206),
  A('sing', '🎼', NEW_206),
  A('play', '🎠', { ...LATE_206, spelled: [['p', 'p'], ['l', 'l'], ['ay', 'long_a']] }),
  A('eat', '🍽️', { ...LATE_206, spelled: [['ea', 'long_e'], ['t', 't']] }),
  A('sleep', '🛌', { ...LATE_206, ...SPELL, spelled: [['s', 's'], ['l', 'l'], ['ee', 'long_e'], ['p', 'p']] }),
  A('fly', '🦸', { ...LATE_206, ...SPELL, spelled: [['f', 'f'], ['l', 'l'], ['y', 'long_i']] }),
  A('hide', '🙈', { ...LATE_206, spelled: [['h', 'h'], ['i', 'long_i'], ['d', 'd'], ['e', '']] }),
  A('light', '💡', { ...LATE_206, ...SPELL, spelled: [['l', 'l'], ['igh', 'long_i'], ['t', 't']] }),
  A('grow', '🌻', { ...LATE_206, ...SPELL, spelled: [['g', 'g'], ['r', 'r'], ['ow', 'long_o']] }),
  A('throw', '🤾', { ...LATE_206, spelled: [['th', 'th'], ['r', 'r'], ['ow', 'long_o']] }),
  A('cold', '🧣', { ...LATE_206, spelled: [['c', 'c'], ['o', 'long_o'], ['l', 'l'], ['d', 'd']] }),
  A('fall', '🍌', { ...LATE_206, spelled: [['f', 'f'], ['all', 'all']] }),
  A('look', '🔭', { ...LATE_206, spelled: [['l', 'l'], ['oo', 'short_oo'], ['k', 'k']] }),
  A('push', '🛒', { ...LATE_206, spelled: [['p', 'p'], ['u', 'short_oo'], ['sh', 'sh']] }),
  A('pull', '🧲', { ...LATE_206, spelled: [['p', 'p'], ['u', 'short_oo'], ['ll', 'l']] }),
  A('blue', '🔵', { ...LATE_206, spelled: [['b', 'b'], ['l', 'l'], ['ue', 'long_oo']] }),
  A('green', '💚', { ...LATE_206, spelled: [['g', 'g'], ['r', 'r'], ['ee', 'long_e'], ['n', 'n']] }),
];

/** The digraphs that are one sound unit (item 056: NG, and QU, whose sound is Q's "kw"). */
const DIGRAPHS = ['sh', 'ch', 'th', 'ck', 'ng', 'qu'] as const;
/** Doubled letters that are one sound (item 056): EGG is E GG, BELL is B E LL; the sound is the single letter's. Not a digraph: BELL stays level 1. */
const DOUBLED = ['ff', 'll', 'ss', 'zz', 'gg', 'bb'] as const;
const VOWELS = 'aeiou';

/** A word's sound units: SHIP is SH I P, DUCK is D U CK, FROG is F R O G, QUEST is QU E S T, BELL is B E LL. */
export function unitsOf(word: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < word.length; i++) {
    const two = word.slice(i, i + 2);
    if ((DIGRAPHS as readonly string[]).includes(two) || (DOUBLED as readonly string[]).includes(two)) {
      out.push(two);
      i++;
    } else out.push(word[i]!);
  }
  return out;
}

/** A unit's sound key: QU is Q's, a doubled letter its single letter's, anything else itself. */
export function soundOf(unit: string): string {
  if (unit === 'qu') return 'q';
  if ((DOUBLED as readonly string[]).includes(unit)) return unit[0]!;
  return unit;
}

/** Is this sound a short vowel? */
const isShort = (sound: string) => sound.length === 1 && VOWELS.includes(sound);

/** Level from the units around the vowel: a digraph (SH, NG, QU, MB, TCH; not a doubled letter) is 3, a blend 2, else 1. */
function levelOf(units: string[], vi: number): Level {
  const digraph = units.some((u) => u.length >= 2 && !(DOUBLED as readonly string[]).includes(u));
  const blend = vi > 1 || units.length - vi - 1 > 1;
  return digraph ? 3 : blend ? 2 : 1;
}

/** Tags from the spelling. Throws for a word that is not one short vowel between consonants, unless `spelled` spells it out. */
export function tag(e: BankEntry): BankWord {
  if (e.spelled) {
    const units = e.spelled.map(([letters]) => letters);
    if (units.join('') !== e.word) throw new Error(`bank: ${e.word} is spelled ${units.join('')}`);
    const sounds = e.spelled.map(([, s]) => s);
    // Item 056: a hand-spelled word with one short vowel and nothing long,
    // silent or (item 058) untaught (THUMB is TH U MB, MB saying M) is tagged
    // like any word. ZEBRA, APPLE, UMBRELLA take the long path.
    // Item 178: two short-vowel syllables (HELMET, GOBLIN) are tagged by the first vowel, level 2 at least.
    const vi = sounds.findIndex(isShort);
    const shorts = sounds.filter(isShort).length;
    // Item 198: nor a short vowel spelled with another letter (WAND's A says O): it would drill the wrong vowel.
    const plain = !sounds.some((s, i) => !s || s.startsWith('long_') || isUntaught(s) || (isShort(s) && units[i] !== s));
    if (shorts > 1 && plain) {
      const level = Math.max(2, levelOf(units, vi)) as Level;
      return { ...e, units, sounds, level, vowel: sounds[vi] as Vowel, onset: units.slice(0, vi).join(''), rime: units.slice(vi).join('') };
    }
    if (shorts === 1 && plain) {
      return { ...e, units, sounds, level: levelOf(units, vi), vowel: sounds[vi] as Vowel, onset: units.slice(0, vi).join(''), rime: units.slice(vi).join('') };
    }
    // A long-vowel or untaught-sound word: level 1 (KEY, YOYO), or `late` (item 056) 3, with the digraphs.
    return { ...e, units, sounds, level: e.late ? 3 : 1, vowel: null, onset: units[0]!, rime: units.slice(1).join('') };
  }
  const units = unitsOf(e.word);
  const vi = units.findIndex((u) => VOWELS.includes(u));
  const vowels = units.filter((u) => VOWELS.includes(u));
  if (vi < 0 || vowels.length !== 1) throw new Error(`bank: ${e.word} is not a one-short-vowel word`);
  const onset = units.slice(0, vi);
  return { ...e, units, sounds: units.map(soundOf), level: levelOf(units, vi), vowel: units[vi] as Vowel, onset: onset.join(''), rime: units.slice(vi).join('') };
}

/**
 * The stored tier (item 127, Matt's): words that frustrated her or would, each
 * with its reason. A stored word keeps its entry, picture, `word_<x>` line,
 * effect and (an action) its move lines, but is in no pool: never read, never
 * shown, never a pad, a gift, a picture or a fetched item, at any difficulty.
 * To bring one back, delete its line here (docs/content.md, *Matt says X*).
 * The grown-ups page lists them apart, with these reasons.
 *
 * Item 178 (Matt, 2026-11-16): the ready pool went live, every stored word but
 * these. Item 127's other 40 (JUG MUG GLASS SACK LAMB TAP BIN MAT DESK JEEP
 * QUEEN VASE HEN RAT GATE; SWISH DASH JOG RUSH ZIP BAM BOP SLAM JAB HUM HEX
 * JIG FIX FOG WET PLOP FLOP SKIP TWIST LIFT SNAP QUEST; JET RAM TOP FIN) are live
 * on their current pictures; item 178's picker (`art_alts_178`) offers a redraw
 * for each whose reason was the picture (briefs `178_<word>_redraw`); item 182
 * promoted Matt's picks, and item 187 the picks from item 183's second round
 * (`art_alts_183`). X-RAY is live too (item 182, Matt 2026-11-16): the one
 * exception to the no-letter-name law, as the only X word (docs/rulings.md).
 *
 * Only real reasons live here (item 191). A word waiting for its picture is
 * not written anywhere: WAITING_FOR_ART (content/art/waiting.ts, generated from
 * public/art/) lists every word whose `pic_<word>` is missing, still the painted
 * placeholder, or one stand-in shared with another word, and such a word is
 * stored with WAITING_WHY until `art:pick` promotes its picture.
 */
export const STORED_WHY: Record<string, string> = {
  // Hunt 11, M66: a sound-out would teach the wrong vowel.
  bush: 'its U is the U of PUT, not of SUN: a wrong short-U word in every sound-out',
  // (Hunt 9 and 10, M40, stored the bedroom's props DRUM LAMP DUCK BLOCK; item 184, Matt 2026-11-16: a toy
  // shown in the bedroom never keeps its word out of play, docs/rulings.md. They are live again.)
};

/** The reason a word waiting for its own picture (WAITING_FOR_ART) is stored. */
export const WAITING_WHY = 'waiting for its own picture (still the painted placeholder): `art:pick` brings it back';

const WAITING = new Set(WAITING_FOR_ART);
const storedWhy = (w: string): string | undefined => STORED_WHY[w] ?? (WAITING.has(w) ? WAITING_WHY : undefined);

export const BANK: BankWord[] = ENTRIES.map(tag).map((w) => {
  const why = storedWhy(w.word);
  return why ? { ...w, stored: why } : w;
});
export const BANK_BY_WORD: Record<string, BankWord> = Object.fromEntries(BANK.map((w) => [w.word, w]));

/** Pictured words she knows on sight (not `odd`, not stored): rooms, key words, the counter, the warm-up, the word machine, fetched items. */
export const THINGS: BankWord[] = BANK.filter((w) => w.role !== 'action' && !w.odd && !w.stored);
/** Words with a battle effect of their own: move pads and the ally's gift. An `odd` `both` word stays one; a stored one does not. */
export const ACTIONS: BankWord[] = BANK.filter((w) => w.role !== 'thing' && !w.stored);
/** Every word she can be given to read: a thing or an action. Not an `odd` thing or a stored word, which are out of play. */
export const LIVE: BankWord[] = BANK.filter((w) => THINGS.includes(w) || ACTIONS.includes(w));
/** The `odd` things out of play (item 040): kept with their pictures and lines, in case Matt overrules one. Not the stored words (STORED). */
export const DROPPED: BankWord[] = BANK.filter((w) => !LIVE.includes(w) && !w.stored);
/** The stored words (item 127, STORED_WHY; item 191, WAITING_FOR_ART): out of play, kept to bring back. */
export const STORED: BankWord[] = BANK.filter((w) => w.stored);
/** Every action word, stored ones too: the voice composer still writes their move lines, so bringing one back needs no synthesis. */
export const ALL_ACTIONS: BankWord[] = BANK.filter((w) => w.role !== 'thing');

export interface CoverageTarget {
  target: number;
  /** Why it is under the usual target. */
  why?: string;
}

/** The coverage rule (item 056): see the header. src/rules/bankAudit.ts measures it; tests/unit/coverage.test.ts fails on a gap. */
export const COVERAGE = {
  /** Familiar pictures per first sound, every letter sound and digraph, unless `first` says less and why. */
  firstTarget: 3,
  first: {
    // Item 178: J V W are back at the usual 3 (JUG JET JEEP, VASE VAT VEST, WIG WIZARD live).
    a: { target: 2, why: 'ANT, APPLE; ALLIGATOR and ASTRONAUT she would not read for years' },
    e: { target: 2, why: 'EGG, ELF; ELK and EDGE are no picture she knows' },
    i: { target: 1, why: 'IGLOO (untaught OO); INSECT she would call a bug, INK and INCH no clear picture' },
    o: { target: 1, why: 'OCTOPUS (untaught schwas); OTTER she would not know, an OX she would call a cow' },
    u: { target: 1, why: 'UMBRELLA (an untaught schwa); UP is an idea, UNDER a place, not a picture' },
    q: { target: 2, why: 'QUEEN, QUILT (live again, item 178); no other Q picture she knows' },
    x: { target: 1, why: 'X-RAY only (live, item 182: the one letter-name exception); no word starts with the KS sound' },
    y: { target: 2, why: 'YOYO, YAK; YAWN, YARN and YOLK need sounds the bank has not got' },
    z: { target: 2, why: 'ZOO, ZEBRA (untaught OO, schwa); ZAP, ZIP and ZIGZAG are move words, ZERO no picture she knows' },
    th: { target: 2, why: 'THUMB, THREE; THORN and THIMBLE she would not know' },
    th_voiced: { target: 0, why: 'THIS, THAT, THE: no picture' },
    ck: { target: 0, why: 'never first' },
    ng: { target: 0, why: 'never first' },
  } as Record<string, CoverageTarget>,
  /** Familiar pictures per last sound, where English ends words on it. */
  last: {
    b: { target: 3 }, d: { target: 3 }, g: { target: 3 }, k: { target: 3 }, l: { target: 3 }, m: { target: 3 },
    n: { target: 3 }, p: { target: 3 }, s: { target: 3 }, t: { target: 3 }, x: { target: 3 },
    ck: { target: 3 }, ng: { target: 3 },
    sh: { target: 2, why: 'FISH, BRUSH; BUSH is stored (hunt 11, M66: its U is not SUN\'s), DISH and CASH no picture yet' },
    f: { target: 2, why: 'ELF, LEAF; CLIFF is no clear picture' },
    z: { target: 2, why: 'CHEESE, NOSE; QUIZ and FIZZ are no picture' },
    ch: { target: 2, why: 'BENCH, WITCH; PEACH to come' },
    th: { target: 2, why: 'BATH, MOTH; TEETH to come' },
  } as Record<string, CoverageTarget>,
  /** Familiar pictures per short vowel. */
  vowelTarget: 8,
  /** Familiar pictures per word-machine family (it needs two to build), and the families that must stay families. */
  familyTarget: 2,
  // Item 178: -IN (PIN BIN FIN) and -IG (PIG WIG FIG) are families again with the pool live, and must stay so;
  // -EG, -OD and -OP (two pictures each) are back too, but not held here.
  families: ['at', 'an', 'ap', 'en', 'et', 'og', 'ug', 'ox', 'un', 'ing', 'ock', 'in', 'ig'],
  /** The Stretchy Bridge (item 054): early words (levels 1-2, short vowel) per first sound, so its far bank shows two that start alike and differ later. */
  bridgeTarget: 3,
  bridgeStarts: ['m', 's', 'f', 'l', 'n', 'r', 'v', 'b', 'c', 'd', 'h', 'p', 't', 'g', 'j'],
  // Item 178: R G V J are at the usual 3 with the pool live (RAT RAM ROD RAFT, GLASS GUM GOBLIN, VAT VEST, JUG JET).
  bridge: {} as Record<string, CoverageTarget>,
  /** Familiar pictures per long vowel (each its own sound line). */
  long: {
    long_e: { target: 3 },
    long_o: { target: 2 },
    long_a: { target: 2 },
    long_i: { target: 2 },
    long_u: { target: 0, why: 'UNICORN has it; no target yet: CUBE and MULE are no picture she knows' },
  } as Record<string, CoverageTarget>,
};

export const VOWEL_LIST: Vowel[] = ['a', 'e', 'i', 'o', 'u'];
export const LEVELS: Level[] = [1, 2, 3];
