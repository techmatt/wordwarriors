/**
 * The episode's state, re-exported by Episode.ts: the `episode` object every scene reads, what an episode starts afresh,
 * and its step list. No Phaser and no import back into this folder, so the
 * draws (`./draws.ts`) and the rules can be unit-tested in node.
 */

import { HOME } from '../../content/house/house';
import { EPISODE_DEFAULTS } from '../config';
import type { ChargedSpell } from '../rules/charge';
import { DEFAULT_LOOK } from '../rules/looks';
import type { RoomPlan } from '../rules/rooms';
import type { MovePlan } from '../rules/moves';
import type { ThrowAsk } from '../rules/volleys';
import type { SceneKey } from '../scenes/keys';
import { DEFAULT_LINES, DEFAULT_STORY, type LineVariants, type Story } from '../rules/story';

export type PrepGame = 'sound' | 'blend' | 'picture';

export type Step =
  | { kind: 'title' }
  | { kind: 'pick'; what: 'hero' | 'ally' | 'villain' }
  | { kind: 'bedroom' }
  | { kind: 'grab' }
  | { kind: 'house'; part: 1 | 2 }
  | { kind: 'battle'; part: 1 | 2 }
  | { kind: 'victory' }
  // Parked v0.1 steps: reachable by ?scene= only.
  | { kind: 'alarm' }
  | { kind: 'prep'; game: PrepGame; index: number }
  | { kind: 'retreat' }
  | { kind: 'spell' };

export type Slot = RoomPlan['slot'];

export interface EpisodeState {
  /** Roster ids: a dad is his form this episode (`dada_matt_lifter`). See src/rules/cast.ts. */
  hero: string;
  ally: string | null;
  villain: string;
  villainWasRandom: boolean;
  /** The costume a villain with several wears this episode (`CharacterSpec.looks` id, item 219): round the house, on her cards and as the battle starts. */
  look: string;
  /** The dad who wakes her (narrates with no ally), in his form; null when both dads are busy. */
  primary: string | null;
  /** The other dad, there in the bedroom too, or null. */
  secondary: string | null;
  /** The quest place (content/house/house.ts PLACES id, or `home`): where the helper takes her to train. */
  place: string;
  /** The bedroom she wakes up in (content/house/bedrooms.ts id), drawn with the cast (`drawBedroom`). */
  bedroom: string;
  prep: PrepGame[];
  /** `item`: the counter-item is made. */
  made: { item: boolean };
  /** Words she read (or spelled) right this episode, in order, for the victory recap. */
  read: string[];
  /** Things fetched, in order (the entry hall's warm-up, then each side room's word): each is a battle item. */
  fetched: string[];
  /**
   * The hub's gift word (item 037): an action word the helper gives her, drawn
   * from the bank (`giftWord`). Her first move choice of each part.
   */
  gift: string | null;
  /**
   * Charge the Spell (item 053): the words she cast in its room, each with its
   * runes in spelling order, and the battle part they fire in (the next one),
   * a word's runes and then the word (item 207). The sounds stay out of
   * `read` and `fetched`; the word itself is read and fetched (item 058).
   *
   * `at`: the round charging now and how many of its runes are charged, for F9 and back.
   */
  charged: { spells: ChargedSpell[]; part: 1 | 2; at?: { word: string; index: number } } | null;
  /** The battles' move choices (item 018), planned before the house: no room asks for one of their right words (`rightPads`). */
  moves: MovePlan | null;
  /**
   * The house: which room holds which sentence, and which rooms are done.
   * `misses`: wrong tries on a round not yet answered, by `<slot>:<word>` (a
   * room), `gift` (the hub's word), `move:<part>:<n>` (a battle's move choice) or `throw:<part>:<n>` (its
   * throw choice, item 209), the battle's with `...:done` once it is recorded, so a trip to the parent page (F9) and back neither turns a miss
   * into a first try nor records a choice twice (item 039). `gifts`: the words on the hub's two gift spots (`giftPads`).
   * `throws`: each battle part's throw choices (`throwPlan`).
   */
  house: { plan: RoomPlan[] | null; done: Slot[]; taught: boolean; misses?: Record<string, number>; gifts?: string[]; throws?: Partial<Record<1 | 2, ThrowAsk[]>> };
  /**
   * The home warm-up (item 033, src/rules/grab.ts): the two words she grabs in the
   * entry hall, one after the other (item 207; `at`, the one asked for now, 2 with both
   * found), and the hall's pictures; `level` and `misses` are the one asked for's. Drawn
   * before the house plan, which keeps the words out of its reading.
   */
  grab: { words: string[]; at: number; objects: string[]; level: number | null; misses: number } | null;
  /** The victory scene (content/house/endings.ts id), drawn by the second battle, for its art, or as the victory step opens (`drawEnding`). */
  ending: string | null;
  /** The win has been counted (`countWin`: `remember('ending')`, `episodeDone`), as the victory step opened. */
  endingCounted: boolean;
  /** The showdown's fight style (content/battle/fights.ts id), drawn on first need, before either battle (`fightStyle`, item 031). */
  fight: string | null;
  /** Which quest setup line and hub scene the helper plays (item 037, src/rules/story.ts), drawn with the cast. */
  story: Story;
  /** Which wake-up, bedroom taunt, sorry and victory lines this episode says (item 040, `drawLines`), drawn with the cast. */
  lines: LineVariants;
  /** Choice mode (item 174): a grown-up turned it on, and she picks the ally and the villain (`steps`, `startChoice`). */
  choice: boolean;
  stepIndex: number;
}

/** Episodes finished this session: the parked prep games rotate by it. */
let episodeCount = 0;

/** An episode was finished (`advance` past the victory). */
export function countEpisode(): void {
  episodeCount++;
}

function choosePrep(): PrepGame[] {
  const all: PrepGame[][] = [
    ['sound', 'picture'],
    ['blend', 'sound'],
    ['picture', 'blend'],
  ];
  return all[episodeCount % all.length]!;
}

/** Everything an episode starts afresh, the cast (`castEpisode` draws that) aside: the start state and `resetEpisode`'s. */
export function freshProgress(): Omit<EpisodeState, 'hero' | 'ally' | 'villain' | 'villainWasRandom' | 'look' | 'primary' | 'secondary' | 'place' | 'bedroom' | 'story' | 'lines'> {
  return {
    prep: choosePrep(),
    made: { item: false },
    read: [],
    fetched: [],
    charged: null,
    gift: null,
    moves: null,
    house: { plan: null, done: [], taught: false },
    grab: null,
    ending: null,
    endingCounted: false,
    fight: null,
    choice: false,
    stepIndex: 0,
  };
}

export const episode: EpisodeState = {
  hero: EPISODE_DEFAULTS.hero,
  ally: EPISODE_DEFAULTS.ally,
  villain: EPISODE_DEFAULTS.villain,
  villainWasRandom: false,
  look: DEFAULT_LOOK,
  primary: EPISODE_DEFAULTS.primary,
  secondary: null,
  place: HOME,
  bedroom: 'julia',
  story: { ...DEFAULT_STORY },
  lines: { ...DEFAULT_LINES },
  ...freshProgress(),
};

/** Is one game being played by itself (item 225, ./sideTrip.ts)? Then `episode` is that game's, and hers waits. */
export const tripOn = { now: false };

export function steps(e: Pick<EpisodeState, 'choice'> = episode): Step[] {
  // Choice mode (item 174) comes first: she is the hero, so it never picks one.
  const picks: Step[] = e.choice
    ? [
        { kind: 'pick', what: 'ally' },
        { kind: 'pick', what: 'villain' },
      ]
    : EPISODE_DEFAULTS.pickScreens
      ? [
          { kind: 'pick', what: 'hero' },
          { kind: 'pick', what: 'ally' },
          { kind: 'pick', what: 'villain' },
        ]
      : [];
  return [
    { kind: 'title' },
    ...picks,
    { kind: 'bedroom' },
    { kind: 'grab' },
    { kind: 'house', part: 1 },
    { kind: 'battle', part: 1 },
    { kind: 'house', part: 2 },
    { kind: 'battle', part: 2 },
    { kind: 'victory' },
  ];
}

export function currentStep(e: Pick<EpisodeState, 'choice' | 'stepIndex'> = episode): Step {
  return steps(e)[e.stepIndex] ?? { kind: 'title' };
}

// A prep step has no scene of its own: it opens its game's (`sceneForStep`).
const SCENE_FOR: Record<Exclude<Step['kind'], 'prep'>, SceneKey> = {
  title: 'Title',
  pick: 'Pick',
  bedroom: 'Bedroom',
  grab: 'Entry',
  house: 'Hub',
  battle: 'Battle',
  // The victory step opens on the recap, which goes on to its scene (item 207: the other way round, she
  // watched the battle's end and the scene in one go).
  victory: 'Victory',
  alarm: 'Alarm',
  retreat: 'Retreat',
  spell: 'Spelling',
};

/** The scene a step opens on: a parked prep step opens its game's scene. */
export function sceneForStep(step: Step): SceneKey {
  if (step.kind !== 'prep') return SCENE_FOR[step.kind];
  return step.game === 'sound' ? 'SoundToLetter' : step.game === 'blend' ? 'BlendPath' : 'WordToPicture';
}

/** True for a step kind that has a scene (a `?scene=` value jumpTo can take). */
export function isStepKind(kind: string): kind is Step['kind'] {
  return kind === 'prep' || Object.prototype.hasOwnProperty.call(SCENE_FOR, kind);
}
