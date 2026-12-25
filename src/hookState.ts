/**
 * What the scenes publish for the tests to steer by (`room`, `battle`...),
 * read by the test hooks (`window.__ww`, src/testHooks.ts) and the QA probe
 * (src/qa/probe.ts). Its own module so neither imports the other for it.
 */

import type { SceneKey } from './scenes/keys';

export interface SpotInfo {
  id: string;
  x: number;
  y: number;
  /** Whether choosing it answers the current item correctly (null = not a question). */
  correct: boolean | null;
  /** Where she stood the first frame it was published (the bug-hunt checker's `spawn-in-reach`, hunt 9). */
  from?: { x: number; y: number };
}

export interface RoomInfo {
  scene: SceneKey;
  /** Changes every item: `<game>:<index>:<target>`. Wait for `=== expected`. */
  round: string;
  locked: boolean;
  /** The spot the green dot is over: a green now takes it. */
  dot: string | null;
  /** Where she stands, and the image she walks as (her outfit: `char_julia_chef` in a chef episode). */
  player: { x: number; y: number; art: string };
  spots: SpotInfo[];
  /** Every spot drawn at all (enabled or not), by id: a door she cannot use yet is not drawn. */
  shown: string[];
  /** Minigame debug mode's room (item 086): the games on its pedestals, and those finished from it (checked). */
  debug?: { done: string[]; games: string[] };
  /** The bedroom (item 215): which, and its showpiece: greens it has taken, what it is up to, whether she rides, who follows her; `people` who is in the room, their feet and height; `loose` what is not in its place just now (a toy tipped over, her size), for the checker. */
  bedroom?: { id: string; asleep: boolean; turn: number; busy: boolean; riding: boolean; state: string; followers: number; hero: { rise: number; size: number }; toys: { id: string; busy: boolean; dressed: boolean }[]; people: { id: string; x: number; y: number; h: number }[]; loose: string[] };
  /** Ghost boxes in Spelling: the word and how many letters are in. */
  spelling?: { word: string; filled: number };
  /** The sentence game (`gap`: a little word is missing, item 206): its tokens (upper case), key word, frame, which pass, the token in play, and every token her turn's read lit, in order. `nth` of `of`: the visit's task on now (item 207); `smudged`: the attic's note still hides its last word. */
  sentence?: { nth: number; of: number; smudged: boolean; tokens: string[]; key: string; frame: string; pass: 'listen' | 'read' | 'find' | 'done'; index: number; gap: { word: string; at: number; words: string[]; open: boolean; lit: boolean } | null; skipped: boolean; readLit: number[] };
  /** The home warm-up (item 033): the word to grab now, of the hall's two `words` (item 207), its level on the ramp (1 easiest), misses so far, the hall's pictures. */
  grab?: { word: string; words: string[]; level: number; misses: number; objects: string[]; phase: string };
  /** The word machine (item 026): the round in play (`index` of `rounds`), its tiles, and what is in the slot. */
  machine?: {
    mode: string;
    index: number;
    rounds: string[];
    word: string;
    rime: string;
    family: string[];
    tiles: { letter: string; makes: string; real: boolean }[];
    phase: 'intro' | 'pick' | 'check' | 'done';
    slotted: string | null;
    misses: number;
  };
  /**
   * Charge the Spell (item 053): the visit's words (item 140), the round on
   * now (`round`, its `word` and `runes`), the rune lit (`index`, `sound`),
   * the phase, and what is charged.
   */
  charge?: {
    /** Every word the visit spells, a round each (item 140), and the round on now. */
    words: string[];
    round: number;
    /** The word this round's runes spell (item 058). */
    word: string;
    runes: string[];
    index: number;
    sound: string;
    phase: 'sounds' | 'prompt' | 'sayback' | 'charging' | 'cast' | 'casting' | 'done';
    charged: string[];
    /** Game time (scene clock) since the visit began (item 059). */
    elapsedMs: number;
    /** Each slot's scale at the top and its letter's (item 200: 1 and 1 whenever nothing pulses). */
    sizes: { slot: number; letter: number }[];
  };
  /**
   * The Stretchy Bridge (item 054): the visit's words, the one on the bridge
   * (`index`, `word`, its stones' `units`, the far bank's `pictures`, its help
   * `level`), the phase, the stone she stands on (-1 none), whether the stones
   * sound now, any help so far, wrong picks, and the sound held now.
   */
  bridge?: {
    words: string[];
    index: number;
    word: string;
    units: string[];
    pictures: string[];
    level: number;
    phase: 'intro' | 'slide' | 'replay' | 'pick' | 'check' | 'done';
    stone: number;
    voiced: boolean;
    aided: boolean;
    misses: number;
    holding: string | null;
  };
  /**
   * The Shape-Shifter (item 096): the chain's first creature and the words
   * read, the link now (`index`; `from` the creature before, `word` the new
   * one, `pos` the letter changed), its beat, what stands in the room
   * (pictures or letter stones), the label on the creature, the help level
   * and whether the changed letter is lit, the phase, wrong picks and any help.
   */
  shifter?: {
    start: string;
    words: string[];
    index: number;
    from: string;
    word: string;
    pos: number;
    beat: 'read' | 'fix';
    options: string[];
    label: string;
    level: number;
    lit: boolean;
    phase: 'intro' | 'pick' | 'check' | 'done';
    misses: number;
    aided: boolean;
  };
  /**
   * The rhyme room (item 139): every round's printed word (`words`), the
   * round now (`index`; its family, its two shown words, the printed `word`,
   * the pictures standing in the room), the help level, whether the printed
   * word was sounded out unasked, the phase, wrong picks and any help.
   */
  rhyme?: {
    words: string[];
    index: number;
    rime: string;
    shown: string[];
    /** The words on the cards now (hunt 11): the last round's, under its praise, until the next round's are set out. */
    onCards: string[];
    /** The third place's card back, how solid (hunt 11): faint (0.45) under its question mark, a card like the others once a right pick lands. */
    thirdCard: number;
    word: string;
    options: string[];
    level: number;
    sounded: boolean;
    phase: 'intro' | 'pick' | 'check' | 'done';
    misses: number;
    aided: boolean;
  };
}

/** A main fighter in the hooks: `box` is its picture's bounds now, [left, top, right, bottom] (hunt 12: the checker's `fighter-offscreen`, `pad-under-fighter`). */
interface BattleFighter {
  id: string;
  hp: number;
  status: string | null;
  /** The status is from a word she read: a super, a thrown thing (`AbilitySpec.sure`). */
  sure: boolean;
  art: string;
  drawn: number;
  box: number[];
  /** On the stage (false running in, and in the retreat's run off the edge). */
  onStage: boolean;
}

export interface BattleInfo {
  part: number;
  /** The showdown's fight style (item 031) and what its staging reports (a race lead, the rope's knot...). */
  fight: string;
  stage: Record<string, unknown>;
  phase: string;
  /** The closing fade has started (hunt 10: F9 waits it out). */
  fading?: boolean;
  t: number;
  /** `art`: the image each fights as (an outfit's, for a hero in one); `drawn`: its picture's height on screen standing still (no squash, bob or grow). */
  heroes: BattleFighter[];
  villains: BattleFighter[];
  minions: number;
  /** Her team's clones standing (MASK's "three of her pop up"): none while a move choice is open (hunt 11). */
  heroClones: number;
  /** The leftmost and rightmost x of her whole side in the fight, whoever they have summoned too: what the villain's coil lies in the middle of. */
  heroSpan: [number, number] | null;
  abilitiesFired: number;
  ultimates: number;
  combos: number;
  movePicks: number;
  /** Throw choices picked right this part (item 209). */
  throwPicks: number;
  /** The move choice: its words standing in the arena as pads (`spots`) she walks onto. */
  choice: {
    words: string[];
    right: string;
    /** What it asks for: a move, a little word (item 206) or a thing to throw (item 209); `lit`: a little word's hint is lighting the right pad. */
    kind: 'move' | 'little' | 'throw';
    lit: boolean;
    open: boolean;
    misses: number;
    /** Where she stood as the pads went down (hunt 7). */
    from: { x: number; y: number };
    spots: { word: string; x: number; y: number }[];
    /** The idle stick hint is beside her hero (item 043, M5). */
    stickHint: boolean;
    /** Where the stick hint's nub has swayed to, px from its middle (item 092: it sways on the wall clock); null with no hint. */
    stickNub: number | null;
    /** Each sign's plate and each teammate's body, [left, top, right, bottom] (item 043, M6). */
    signs: number[][];
    team: { id: string; box: number[] }[];
    /** The villain's body, the same way (item 071, M8, M17), or null with no villain standing. */
    villain: number[] | null;
  } | null;
  /** Her hero's position on the arena floor. */
  me: { x: number; y: number } | null;
  /** Fetched items used this part. */
  itemsUsed: number;
  /** Charge the Spell's runes fired this part (item 053). */
  runesFired: number;
  /** Roars, cackles, growls and grunts so far this part (item 206). */
  cries: number;
  /** A story fight (item 107): the beat playing, and her walk to a safe spot or the hoard while one is open. */
  story: { beat: string | null; walk: { kind: string; spot: { id: string; x: number; y: number }; reached: boolean } | null } | null;
}

/** The victory recap's cards so far: each word and the picture beside it. */
export interface RecapCard {
  word: string;
  picture: string | null;
}

/** The victory scene (item 027): which, who is in it (roster ids, villain last), its lines and what has been said. */
export interface EndingInfo {
  id: string;
  people: string[];
  art: string[];
  lines: string[];
  said: string[];
  done: boolean;
}

/** THE END (item 085): its background art, the heroes on it, its words, and whether Dad's 2 is waiting. */
export interface TheEndInfo {
  art: string;
  heroes: string[];
  text: string;
  dad: boolean;
}

/** A Wait screen (item 150): the scene it held, the art it waited for, and how long it stood (wall clock; -1 while it stands). */
export interface WaitShown {
  key: SceneKey;
  ids: string[];
  ms: number;
}

export const hookState: {
  room: RoomInfo | null;
  battle: BattleInfo | null;
  recap: RecapCard[];
  /** The recap is said: a last look at it, then the victory scene comes by itself (item 214). */
  recapDone: boolean;
  ending: EndingInfo | null;
  theEnd: TheEndInfo | null;
  /** The scene last opened; '' before the first. */
  scene: SceneKey | '';
  /** Every Wait screen so far (item 150). */
  waits: WaitShown[];
} = {
  room: null,
  battle: null,
  recap: [],
  recapDone: false,
  ending: null,
  theEnd: null,
  scene: '',
  waits: [],
};
