/**
 * Planning the episode's three rooms (`episodePlans`): which game each plays,
 * what each reads, and the key words. Pure: no Phaser, unit-tested. The
 * sentence game's own word rules
 * (`distractors`, when a frame is solid) stay there.
 *
 * Item 015: the episode picks its three frames first (two different fetch
 * frames for the side rooms, one counter frame for the attic, each weighted
 * toward shaky frames), then draws three different key words from her word
 * bag (ProgressStore `bag`): without replacement across episodes, weighted
 * toward shaky words. The counter word is drawn like the others, so any
 * pictured word can beat any villain. Each room shows three objects: the
 * key word's picture and two other picture words.
 *
 * Item 037: the bag is every pictured word of the word bank
 * (content/phonics/bank.ts), and every draw weighs a word through
 * src/rules/bank.ts (shakiness x coverage x recency x need), so key words spread
 * over the vowels and first sounds; every word is in play (item 067). The
 * room's other pictures are chosen for reading (`distractors`).
 *
 * A word is asked for once an episode: no key word is the warm-up's word, the
 * gift, a right pad of either battle or a word another room reads. Heard, shown
 * or belonging to somebody elsewhere in the episode is no reason to keep a word
 * out (Matt, 2026-12-22, docs/rulings.md, *Words are used broadly*). Nor may a
 * sentence print its own key word.
 */

import { CHARACTER_BY_ID } from '../../content/battle/roster';
import { FETCH_ITEMS, FRAME_BY_ID, NO_ARTICLE, NOT_FETCHED, NUMBER_WORDS, sentence, tokenWord, type Fill, type Sentence } from '../../content/phonics/sentences';
import { ACTIONS } from '../../content/phonics/bank';
import { NAMED_COUNTER_BOOST } from '../config';
import { MINIGAMES, SENTENCE_GAMES, drawGames, lastGames, repeatsLast, type Minigame, type MinigameKind } from './minigames';
import { machineWords, planMachine, type MachinePlan } from './wordMachine';
import { chargeRunes, chargeWords, gestureWords, planCharge, type ChargePlan } from './charge';
import { bridgeWords, planBridge, type BridgePlan } from './bridge';
import { planShifter, shifterWords, type ShifterPlan } from './shifter';
import { planRhyme, rhymeWords, type RhymePlan } from './rhyme';
import type { SceneKey } from '../scenes/keys';
import type { ProgressStore } from '../state/ProgressStore';
import { BAG_WORDS, drawKey } from './bank';
import { LITTLE } from '../config';
import { LITTLE_WORDS } from '../../content/phonics/little';
import { drawLittle, littleAsk, type LittleAsk } from './little';
import { pick, shuffle, type Rand } from './random';
import { distractors } from './sentences';

interface PlanBase {
  /** `a` and `b` are the hub's two side-room doors; `counter` is the attic. */
  slot: 'a' | 'b' | 'counter';
  /** Side room id (content/house/house.ts SIDE_ROOM_BY_ID): the house's or the quest place's. */
  room: string;
  /** The minigame played there (src/rules/minigames.ts) and its scene. */
  game: string;
  scene: SceneKey;
  /** The word the room ends in: its prize (the picture on the hub door), the counter in the attic. */
  key: string;
  /** Every word she reads there, in order, `key` last: from a fetch room, each is a battle item. */
  fetches: string[];
}

/** The sentence game's room. */
export interface SentencePlan extends PlanBase {
  kind: 'sentence';
  sentence: Sentence;
  /** The three objects in the room (key word included), in left-to-right order. */
  objects: string[];
  /** The gap (item 206): a little word of the sentence, at token `at`, is missing and she finds it among `words`; the last word is only said and shown. */
  gap?: LittleAsk & { at: number };
}

/** The word machine's room (item 026): the words it builds, `fetches`, in its plan's rounds. */
export interface MachineRoomPlan extends PlanBase {
  kind: 'machine';
  machine: MachinePlan;
}

/**
 * Charge the Spell's room (item 053): the visit's words and their runes, a
 * round each (item 140). `fetches` are the words, each a battle item, `key`
 * the last; the runes go to the battle as `episode.charged`.
 */
export interface ChargeRoomPlan extends PlanBase {
  kind: 'charge';
  charge: ChargePlan;
}

/** The Stretchy Bridge's room (item 054): the words it crosses, `fetches`, in its plan's rounds. */
export interface BridgeRoomPlan extends PlanBase {
  kind: 'bridge';
  bridge: BridgePlan;
}

/** The Shape-Shifter's room (item 096): the chain it walks, the words read, `fetches`, its links' new words. */
export interface ShifterRoomPlan extends PlanBase {
  kind: 'shifter';
  shifter: ShifterPlan;
}

/** The rhyme room (item 139): its rounds, the words read, `fetches`, each round's printed word. */
export interface RhymeRoomPlan extends PlanBase {
  kind: 'rhyme';
  rhyme: RhymePlan;
}

export type RoomPlan = SentencePlan | MachineRoomPlan | ChargeRoomPlan | BridgeRoomPlan | ShifterRoomPlan | RhymeRoomPlan;

/** The bank's action words: kept out of the key words when the episode's own move pads are not given. */
const ACTION_WORDS: string[] = ACTIONS.map((w) => w.word);

/** Words a side room can fetch (each has a battle item). */
const FETCHABLE = new Set(FETCH_ITEMS.map((i) => i.word));

function objectsFor(store: ProgressStore, s: Sentence, rand: Rand): string[] {
  const key = s.key;
  // Shuffled so the answer is not always in the same place.
  return shuffle([key, ...distractors(store, key, rand, 2, s.tokens.map(tokenWord))], rand);
}

export interface EpisodeInput {
  fill: Fill;
  /** The hub's gift word (an action word she reads in the battle): never a key word. */
  gift: string;
  /** The two side rooms (SIDE_ROOMS ids) for doors a and b, and the attic. */
  rooms: [string, string];
  counterRoom: string;
  /**
   * The words she reads on the move pads, both battles (`rightPads`): no room
   * asks for one of them, so a right answer never comes twice. A `both` word
   * (NET) can be either, never both in one episode. Without it, every action
   * word of the bank is kept out.
   */
  moveWords?: string[];
  /** The rooms' games, a, b and counter (`drawGames`); drawn here when not given. */
  games?: [Minigame, Minigame, Minigame];
  /** The pool `games` is drawn from when not given (default: every minigame). */
  pool?: Minigame[];
  /** The warm-up's word, asked for and answered in the hall: no room asks for it again. */
  warmup?: string;
  /**
   * Never a key word or the attic's counter, but read in the other games as any word: BED, the bed she wakes in
   * and presses green on (hunt 12; Matt's ruling by name, docs/rulings.md).
   */
  notKeys?: string[];
  /**
   * Words the counter room's backdrop paints (`SideRoomSpec.pictures`, hunt 12, M85: the hideout's treasure
   * chest behind ...DOES NOT LIKE THE CHEST): never the attic's counter word there.
   */
  notCounter?: string[];
  /**
   * Some sentences blank a little word instead (item 206; LITTLE.sentence of them): never one of
   * `avoid` (the battles'). `only`: this one wherever a frame has it (`?blank=`). Without it, none does.
   */
  little?: { avoid: string[]; only?: string };
}

/** What the planners share while an episode's rooms are planned (`episodePlans`). */
interface PlanContext {
  store: ProgressStore;
  rand: Rand;
  fill: Fill;
  /** Words no room may ask for: the ones she reads outside the rooms (the warm-up's, the gift, the right pads), and what Charge's gestures show. */
  avoid: Set<string>;
  /** The villain's own named counter word (HAT for Evil Tiamat), if any: the attic's to draw. */
  named: string[];
  /** Every word the rooms planned so far read (each a battle item), in planning order. */
  taken: string[];
}

type RoomBase = Omit<PlanBase, 'fetches'>;

/**
 * How a kind with words of its own plans its room (the word machine, the
 * bridge, the Shape-Shifter, Charge the Spell): before any key is drawn, kept clear of the rooms
 * planned before it, its key the last word it reads, so a fetch room only.
 */
interface OwnWordsPlanner<P> {
  /** The room's own words; null when it cannot this episode (a sentence game plays instead). */
  plan(ctx: PlanContext, g: Minigame): P | null;
  /** Every word read there, in order, its key last. */
  reads(plan: P): string[];
  /** Charge the Spell's gestures: what they show is no key word drawn after it. */
  gestures?(plan: P): string[];
  room(base: RoomBase, plan: P): RoomPlan;
}

/** How a kind that draws its key from the bag plans its room (the sentence game). */
interface KeyPlanner {
  /** Words it prints beside its key word (a frame's own words): never its own key. */
  shows(g: Minigame, fill: Fill): string[];
  room(base: RoomBase, ctx: PlanContext & { game: Minigame }): RoomPlan;
}

type KindPlanner = OwnWordsPlanner<unknown> | KeyPlanner;

// The word machine builds several words (item 026): none a word she reads elsewhere this episode,
// nor the villain's own named counter word, so the attic can still draw it (item 092: Evil Tiamat's
// machine built HAT and the Magic Hat never came), as the bridge and Charge keep it.
const MACHINE: OwnWordsPlanner<MachinePlan> = {
  plan: (ctx) => {
    const m = planMachine(ctx.store, { avoid: [...ctx.avoid, ...ctx.named] }, ctx.rand);
    // No family has two words this episode can use (it never happens with today's words).
    return m.rounds.length ? m : null;
  },
  reads: machineWords,
  room: (base, m) => ({ ...base, kind: 'machine', machine: m, fetches: machineWords(m) }),
};

// The Stretchy Bridge (item 054) reads several words too, never the
// villain's own named counter word, so the attic can still draw it.
const BRIDGE: OwnWordsPlanner<BridgePlan> = {
  plan: (ctx) => planBridge(ctx.store, { avoid: [...ctx.avoid, ...ctx.named], taken: ctx.taken }, ctx.rand),
  reads: bridgeWords,
  room: (base, b) => ({ ...base, kind: 'bridge', bridge: b, fetches: bridgeWords(b) }),
};

// The Shape-Shifter (item 096) reads a chain of words, never the villain's named counter word.
const SHIFTER_PLANNER: OwnWordsPlanner<ShifterPlan> = {
  plan: (ctx) => planShifter(ctx.store, { avoid: [...ctx.avoid, ...ctx.named], taken: ctx.taken }, ctx.rand),
  reads: shifterWords,
  room: (base, p) => ({ ...base, kind: 'shifter', shifter: p, fetches: shifterWords(p) }),
};

// The rhyme room (item 139) reads a word a round, never the villain's named counter word.
const RHYME_PLANNER: OwnWordsPlanner<RhymePlan> = {
  plan: (ctx) => planRhyme(ctx.store, { avoid: [...ctx.avoid, ...ctx.named], taken: ctx.taken }, ctx.rand),
  reads: rhymeWords,
  room: (base, p) => ({ ...base, kind: 'rhyme', rhyme: p, fetches: rhymeWords(p) }),
};

// Charge the Spell (item 058) spells its words (two since item 140), each a battle item. Its runes'
// gestures show things (the /e/ rune's chick, item 074; since item 156 what their texts say no
// longer counts), so it is no word whose gestures show a word she reads after it, and the keys
// keep clear of what they show.
const CHARGE: OwnWordsPlanner<ChargePlan> = {
  plan: (ctx) => {
    const later = [...ctx.avoid, ...ctx.taken, ...ctx.named];
    return planCharge(ctx.store, { avoid: later, later }, ctx.rand);
  },
  reads: chargeWords,
  gestures: (c) => gestureWords(chargeRunes(c)),
  room: (base, c) => ({ ...base, kind: 'charge', charge: c, fetches: chargeWords(c) }),
};

// The sentence game prints its frame's words; its key word is drawn from the bag.
const SENTENCE: KeyPlanner = {
  shows: (g, fill) => sentence(g.frame!, fill, 'x').tokens.slice(0, -1).map(tokenWord),
  room: (base, { store, rand, fill, game }) => {
    const s = sentence(game.frame!, fill, base.key);
    return { ...base, kind: 'sentence', fetches: [base.key], sentence: s, objects: objectsFor(store, s, rand) };
  },
};

/** Each kind's planner: a new kind is a minigame entry plus its planner here. */
const PLANNERS: Record<MinigameKind, KindPlanner> = { machine: MACHINE, bridge: BRIDGE, shifter: SHIFTER_PLANNER, rhyme: RHYME_PLANNER, charge: CHARGE, sentence: SENTENCE };

/**
 * The order the kinds with words of their own plan them: each keeps clear of
 * the words read in those planned before it. A new such kind takes its place here.
 */
const PLAN_ORDER: MinigameKind[] = ['machine', 'bridge', 'shifter', 'rhyme', 'charge'];

const plannerOf = (g: Minigame): KindPlanner => {
  const p = PLANNERS[g.kind] as KindPlanner | undefined;
  if (!p) throw new Error(`episodePlans: ${g.id} has no planner for its kind (${g.kind})`);
  return p;
};

/** A room whose game has planned its own words: what it reads, what its gestures show, and its room's plan. */
interface Planned {
  reads: string[];
  gestures: string[];
  room(base: RoomBase): RoomPlan;
}

/** Plan a game's own words (null: it cannot), adding what it reads to the context for the rooms planned after it. */
function planOwn<P>(planner: OwnWordsPlanner<P>, ctx: PlanContext, g: Minigame): Planned | null {
  const p = planner.plan(ctx, g);
  if (p === null) return null;
  const reads = planner.reads(p);
  ctx.taken.push(...reads);
  return { reads, gestures: planner.gestures?.(p) ?? [], room: (base) => planner.room(base, p) };
}

/** The little words a frame prints. */
const littleIn = (frame: string): string[] => FRAME_BY_ID[frame]!.text.split(' ').map(tokenWord).filter((t) => LITTLE_WORDS.includes(t));

/**
 * Which sentence rooms have a gap (item 206), and its word, by room. The word is drawn first, of
 * those the room's kind of frame can hold, then a frame with it: the room's own when it has it,
 * else another in its place (`games` changes), so each word comes round whatever frame was drawn; in
 * the attic never last episode's (`repeatsLast`).
 */
function drawGaps(store: ProgressStore, games: Minigame[], { avoid, only }: { avoid: string[]; only?: string }, rand: Rand): (string | undefined)[] {
  const used = [...avoid];
  const last = only ? [] : lastGames(store);
  return games.map((g, i) => {
    if (g.kind !== 'sentence' || (!only && rand() >= LITTLE.sentence)) return undefined;
    const slot = i === 2 ? 'counter' : 'fetch';
    const pool = SENTENCE_GAMES.filter((s) => s.slots.includes(slot) && (s === g || (!games.includes(s) && (slot === 'fetch' || !repeatsLast(last, slot, s.id)))));
    const words = [...new Set(pool.flatMap((s) => littleIn(s.frame!)))].filter((w) => !used.includes(w) && (!only || w === only));
    if (!words.length) return undefined;
    const word = drawLittle(store, rand, [], words);
    const has = pool.filter((s) => littleIn(s.frame!).includes(word));
    games[i] = has.includes(g) ? g : pick(has, rand);
    used.push(word);
    return word;
  });
}

/**
 * The episode's three room plans: fetch rooms a and b, then the attic's
 * counter sentence. Draws three words from the bag (spent as she reads them).
 */
export function episodePlans(store: ProgressStore, input: EpisodeInput, rand: Rand = Math.random): [RoomPlan, RoomPlan, RoomPlan] {
  const { fill, gift } = input;
  // The rooms' games come from the minigame pool (item 025); each sentence game is a frame.
  const games = [...(input.games ?? drawGames(store, rand, input.pool))] as [Minigame, Minigame, Minigame];
  if ('plan' in plannerOf(games[2])) throw new Error(`episodePlans: ${games[2].id} is a fetch room, not the counter`);

  // The words she reads outside the rooms: the gift, the right pads and the warm-up's.
  const avoid = new Set([gift, ...(input.moveWords ?? ACTION_WORDS), ...(input.warmup ? [input.warmup] : [])]);
  const named = CHARACTER_BY_ID[fill.villain]?.counter.word;
  const ctx: PlanContext = { store, rand, fill, avoid, named: named ? [named] : [], taken: [] };
  const notKeys = new Set(input.notKeys ?? []);

  // The games with words of their own plan them first, kind by kind, so the
  // sentence rooms and the counter keep clear of all of them.
  const own: (Planned | null)[] = [null, null, null];
  for (const kind of PLAN_ORDER) {
    games.forEach((g, i) => {
      const planner = plannerOf(g);
      if (g.kind !== kind || !('plan' in planner)) return;
      own[i] = planOwn(planner, ctx, g);
      if (own[i]) return;
      // It cannot this episode: that room plays a sentence game instead.
      games[i] = (input.pool ?? MINIGAMES).find((s) => s.kind === 'sentence' && s.slots.includes('fetch') && !games.includes(s))!;
    });
  }
  games.forEach((g, i) => {
    if ('plan' in plannerOf(g) && !own[i]) throw new Error(`episodePlans: ${g.kind} has no place in PLAN_ORDER`);
    for (const w of own[i]?.gestures ?? []) avoid.add(w);
  });
  const { taken } = ctx;
  const gaps = input.little ? drawGaps(store, games, input.little, rand) : [];

  // A frame ending "...A {x}" takes no word starting with a vowel: no WE NEED A ANT (item 039).
  const fits = (i: number) => {
    const f = games[i]!.frame;
    const article = f ? tokenWord(sentence(f, fill, 'x').tokens.at(-2) ?? '') : '';
    // A number word only where it reads right (item 093, M23: no WE NEED A THREE, no TIAMAT HIDES FROM THE THREE).
    const numbers = !f || FRAME_BY_ID[f]?.numbers === true;
    // X-RAY starts on a vowel sound too (item 058: no WE NEED A XRAY); nor a word that takes
    // no "A" (item 069: SCAR NEEDS A CHEESE); nor one the frame itself rules out (hunt 10, M49: RAN AWAY FROM THE ZOO).
    const not = (f && FRAME_BY_ID[f]?.not) || [];
    // Nor a word the sentence prints itself: WE CAN USE THE CAN shows its answer.
    const prints = f ? SENTENCE.shows(games[i]!, fill) : [];
    const one = article === 'a' || Boolean(f && FRAME_BY_ID[f]?.one);
    return (w: string) => (numbers || !NUMBER_WORDS.has(w)) && !(one && NO_ARTICLE.has(w)) && !not.includes(w) && !prints.includes(w) && (article !== 'a' || !/^[aeiou]|^x/.test(w));
  };
  const keys: string[] = [];
  for (let i = 0; i < 2; i++) {
    // A game with its own words ends on the last of them.
    const o = own[i];
    if (o) {
      keys.push(o.reads.at(-1) ?? '');
      continue;
    }
    // Not the villain's named counter word either: the attic's to draw (item 092). Nor MOM or DAD (hunt 9, M41).
    const eligible = BAG_WORDS.filter((w) => FETCHABLE.has(w) && !NOT_FETCHED.has(w) && !avoid.has(w) && !notKeys.has(w) && !keys.includes(w) && !taken.includes(w) && !ctx.named.includes(w)).filter(fits(i));
    keys.push(drawKey(store, eligible, rand, [...keys, ...taken]));
  }
  // The counter: not a word fetched this episode. Every bag word is decodable (item 009;
  // the long-vowel KEY and YOYO too since item 048, and may be the counter: item 090).
  // Nor a thing its room's backdrop paints (hunt 12, M85).
  const backdrop = new Set(input.notCounter ?? []);
  const eligible = BAG_WORDS.filter((w) => !avoid.has(w) && !notKeys.has(w) && !backdrop.has(w) && !keys.includes(w) && !taken.includes(w)).filter(fits(2));
  keys.push(drawKey(store, eligible, rand, [...keys, ...taken], (w) => (w === named ? NAMED_COUNTER_BOOST : 1)));

  const slots = ['a', 'b', 'counter'] as const;
  const roomIds = [input.rooms[0], input.rooms[1], input.counterRoom];
  return slots.map((slot, i): RoomPlan => {
    const game = games[i]!;
    const base = { slot, room: roomIds[i]!, game: game.id, scene: game.scene, key: keys[i]! };
    const o = own[i];
    if (o) return o.room(base);
    const room = (plannerOf(game) as KeyPlanner).room(base, { ...ctx, game });
    const little = gaps[i];
    if (!little || room.kind !== 'sentence') return room;
    return { ...room, gap: { ...littleAsk(store, little, rand), at: room.sentence.tokens.findIndex((t) => tokenWord(t) === little) } };
  }) as [RoomPlan, RoomPlan, RoomPlan];
}
