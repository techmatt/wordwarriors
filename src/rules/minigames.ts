/**
 * The rooms' minigames (item 025): a weighted pool each episode samples from,
 * apart from the quest, so any game is played in any place. Pure.
 *
 * Each of an episode's three rooms (doors a and b fetch a battle item; the
 * secret room's game fetches the counter) draws one entry that fits its slot,
 * weighted, and no entry comes up twice in an episode. The entries are the
 * sentence game in each of its frames, its weight times how shaky that frame
 * is (so a frame she keeps missing comes back sooner, as before), and the word
 * machine (item 026, fetch rooms only), times how shaky her word families are,
 * and Charge the Spell (item 053, fetch rooms only), times how shaky her
 * letter sounds are, and the Stretchy Bridge (item 054, fetch rooms only),
 * times how shaky the words it can give her are, and the Shape-Shifter (item
 * 096, fetch rooms only), times how shaky the words its chains can use are,
 * and the rhyme room (item 139, fetch rooms only), times how shaky her rhyme
 * families are.
 *
 * A new minigame is one entry here: its kind, its scene, a weight, the
 * slots it can fill. Key 0's debug pedestal for it (`DEBUG_GAMES`) and
 * debug mode in its scene (`DEBUG_ROOMS`, src/episode/debug.ts) follow from
 * that entry by themselves. A new kind is also a `MinigameKind`, its lean here
 * (`LEAN`), its planner and its room plan (src/rules/rooms.ts `PLANNERS`
 * and `RoomPlan`; `PLAN_ORDER` if it plans words of its own). Whatever it
 * is, it must end in a key word she has read (the thing fetched, or the
 * counter), which the room's plan carries as `key` (and every word read
 * there as `fetches`); a non-sentence game brings its own plan alongside, as
 * the machine's `machine`.
 */

import { FAMILIES } from '../../content/phonics/families';
import { FRAMES } from '../../content/phonics/sentences';
import { BRIDGE, CHARGE, RHYME, SHIFTER, VARIETY, WORD_MACHINE } from '../config';
import type { SceneKey } from '../scenes/keys';
import type { ProgressStore } from '../state/ProgressStore';
import { pickWeighted, type Rand } from './random';
import { metShakiness } from './bank';
import { bridgeShakiness } from './bridge';
import { soundShakiness } from './charge';
import { rhymeShakiness } from './rhyme';
import { shifterShakiness } from './shifter';

export type GameSlot = 'fetch' | 'counter';

/**
 * What a minigame is: the sentence game (in one of its frames), the word
 * machine (item 026), Charge the Spell (item 053) or the Stretchy Bridge
 * (item 054) or the Shape-Shifter (item 096) or the rhyme room (item 139). The room's plan carries the
 * same kind (`RoomPlan`).
 */
export type MinigameKind = 'sentence' | 'machine' | 'charge' | 'bridge' | 'shifter' | 'rhyme';

export interface Minigame {
  /** Unique: `sentence:<frame>` for the sentence game in a frame. */
  id: string;
  /** What it is: each kind has its lean here and its planner (src/rules/rooms.ts `PLANNERS`). */
  kind: MinigameKind;
  /** The Phaser scene that plays it. */
  scene: SceneKey;
  /** Its debug-mode pedestal (src/scenes/DebugRoom.ts): a glyph and its name, upper case like all game text. */
  glyph: string;
  name: string;
  /** Relative weight in the draw (1 is ordinary). */
  weight: number;
  /** Which rooms it can be: a fetch room, the secret counter room, or both. */
  slots: GameSlot[];
  /** For the sentence game: its frame (content/phonics/sentences.ts). */
  frame?: string;
}

/** The sentence game in each of its frames: the pool before item 026, and the tests' default (`?games=sentence`). */
export const SENTENCE_GAMES: Minigame[] = FRAMES.map((f): Minigame => ({ id: `sentence:${f.id}`, kind: 'sentence', scene: 'SentenceRoom', glyph: '📜', name: 'SENTENCE', weight: 1, slots: [f.use], frame: f.id }));

/** The word machine: a fetch room only (the counter belongs to the villain's sentence); its plan is the visit's words (src/rules/wordMachine.ts). */
export const WORD_MACHINE_GAME: Minigame = { id: 'word_machine', kind: 'machine', scene: 'WordMachine', glyph: '⚙️', name: 'MACHINE', weight: WORD_MACHINE.weight, slots: ['fetch'] };

/**
 * Charge the Spell (item 053): a fetch room only. CHARGE.words words a visit, each
 * rune's sound said twice, then her green casts the word (its plan:
 * the word and runes, src/rules/charge.ts); the word is a battle item
 * (fetched, item 058) and its runes fire in the next battle. It is one of the phonics games, one of which is
 * forced per episode (FORCE_PHONICS_ROOM, src/episode/plans.ts `roomGames`).
 */
export const CHARGE_GAME: Minigame = { id: 'charge', kind: 'charge', scene: 'ChargeRoom', glyph: '✨', name: 'CHARGE', weight: CHARGE.weight, slots: ['fetch'] };

/**
 * The Stretchy Bridge (item 054): a fetch room only. Words blended across
 * stepping stones (its plan: src/rules/bridge.ts); every word she reads
 * across it is a battle item, like the machine's. It is one of
 * the phonics games, one of which is forced per episode (FORCE_PHONICS_ROOM).
 */
export const BRIDGE_GAME: Minigame = { id: 'bridge', kind: 'bridge', scene: 'BridgeRoom', glyph: '🌉', name: 'BRIDGE', weight: BRIDGE.weight, slots: ['fetch'] };

/**
 * The Shape-Shifter (item 096): a fetch room only. The villain's spell walks
 * a creature down a chain of words, one letter changed a link; she reads each
 * link, walking and green only (its plan: src/rules/shifter.ts). Every word
 * she reads there is a battle item, the last creature among them. It is
 * behind door b of 3 episodes in 7, never two running (SHIFTER_ROOM,
 * items 126 and 137, src/episode/plans.ts `roomGames`).
 */
export const SHIFTER_GAME: Minigame = { id: 'shifter', kind: 'shifter', scene: 'ShifterRoom', glyph: '🦎', name: 'SHIFTER', weight: SHIFTER.weight, slots: ['fetch'] };

/**
 * The rhyme room (item 139): a fetch room only. Two rhyming words shown and
 * said, a third printed, and she walks to its picture (its plan:
 * src/rules/rhyme.ts); every printed word is a battle item. Drawn like the
 * word machine: behind door b in the episodes without the Shape-Shifter.
 */
export const RHYME_GAME: Minigame = { id: 'rhyme', kind: 'rhyme', scene: 'RhymeRoom', glyph: '🎶', name: 'RHYME', weight: RHYME.weight, slots: ['fetch'] };

/** The phonics games FORCE_PHONICS_ROOM puts in every episode, one of them, by weight. */
export const PHONICS_GAMES: Minigame[] = [CHARGE_GAME, BRIDGE_GAME];

/** The pool. */
export const MINIGAMES: Minigame[] = [...SENTENCE_GAMES, WORD_MACHINE_GAME, CHARGE_GAME, BRIDGE_GAME, SHIFTER_GAME, RHYME_GAME];

export const MINIGAME_BY_ID: Record<string, Minigame> = Object.fromEntries(MINIGAMES.map((g) => [g.id, g]));

/**
 * How shaky the word families she has met are, on average: the machine's lean, as a frame's shakiness is the
 * sentence game's. Not the unmet ones (item 224), or a new family in the bank would bring the machine up more.
 */
function familyShakiness(store: ProgressStore): number {
  return metShakiness(store, FAMILIES.map((f) => f.rime));
}

/** Together the fetch frames weigh what five frames would, however many there are (item 206 made them ten). */
const FETCH_FRAMES_WEIGH = 5;

/**
 * A frame's lean: how shaky it is. The fetch frames share one game's weight (`FETCH_FRAMES_WEIGH`)
 * by it, scaled by how shaky the frames she has met are: a new frame leads among the frames, and
 * does not crowd out the machine or the rhyme room.
 */
function frameLean(store: ProgressStore, frame: string): number {
  const lean = store.shakiness('frames', frame);
  const fetch = FRAMES.filter((f) => f.use === 'fetch').map((f) => f.id);
  if (!fetch.includes(frame)) return lean;
  const mean = (ids: string[]) => ids.reduce((n, id) => n + store.shakiness('frames', id), 0) / ids.length;
  const met = fetch.filter((id) => store.stat('frames', id).seen > 0);
  return (lean * FETCH_FRAMES_WEIGH * mean(met.length ? met : fetch)) / (mean(fetch) * fetch.length);
}

/**
 * How much a game's kind leans its weight toward what she finds shaky: a
 * sentence game by its frame, the word machine by her word families, Charge
 * the Spell by her letter sounds, the Stretchy Bridge by its words, the
 * Shape-Shifter by the words its chains can use, the rhyme room by its families.
 */
const LEAN: Record<MinigameKind, (store: ProgressStore, g: Minigame) => number> = {
  sentence: (store, g) => frameLean(store, g.frame!),
  machine: familyShakiness,
  charge: soundShakiness,
  bridge: bridgeShakiness,
  shifter: shifterShakiness,
  rhyme: rhymeShakiness,
};

/** The rotation holding last episode's games, door a, b and the attic, one string (item 137; `rememberPlan`, src/episode/plans.ts). */
export const LAST_GAMES = 'last_games';

/** Last episode's games: door a, door b, the attic (none before her first remembered episode). */
export function lastGames(store: ProgressStore): string[] {
  return store.recentOf(LAST_GAMES).at(-1)?.split(' ') ?? [];
}

/** A game as the strict rotation counts it (item 137): in a side room the sentence game is one game whatever its frame; anything else, its id. */
const sideGame = (id: string): string => (MINIGAME_BY_ID[id]?.kind === 'sentence' ? 'sentence' : id);

/**
 * Whether a game in `slot` would repeat last episode's (item 137): a fetch
 * game that either side room played (by `sideGame`), the attic's own frame.
 */
export function repeatsLast(last: readonly string[], slot: GameSlot, id: string): boolean {
  return slot === 'fetch' ? last.slice(0, 2).some((g) => sideGame(g) === sideGame(id)) : last[2] === id;
}

/**
 * A side room's second sentence (item 207): a fetch frame not among `used`, weighted as the draw of
 * the games is (its lean, and the ones of her last episodes less).
 */
export function drawSecondFrame(store: ProgressStore, used: readonly Minigame[], rand: Rand = Math.random): Minigame {
  const recent = new Set(store.recentOf('games'));
  const open = SENTENCE_GAMES.filter((g) => g.slots.includes('fetch') && !used.includes(g));
  const id = pickWeighted(open.map((g) => g.id), (g) => frameLean(store, MINIGAME_BY_ID[g]!.frame!) * (recent.has(g) ? VARIETY.gameWeight : 1), 1, rand)[0]!;
  return MINIGAME_BY_ID[id]!;
}

/**
 * The episode's three games: two different fetch games (doors a and b), then
 * the counter game. A game's weight is scaled by its kind's lean (`LEAN`).
 * A game she played in her last episodes (the store's `games`) weighs
 * VARIETY.gameWeight as much (item 067). And strictly (item 137): no game of
 * last episode's comes back in its kind of room while another fits
 * (`repeatsLast`); the fresh ones come first, so door a has one before door b.
 */
export function drawGames(store: ProgressStore, rand: Rand = Math.random, pool: Minigame[] = MINIGAMES): [Minigame, Minigame, Minigame] {
  const recent = new Set(store.recentOf('games'));
  const last = lastGames(store);
  const weight = (id: string) => {
    const g = pool.find((m) => m.id === id)!;
    return g.weight * LEAN[g.kind](store, g) * (recent.has(id) ? VARIETY.gameWeight : 1);
  };
  const fits = (slot: GameSlot) => pool.filter((g) => g.slots.includes(slot)).map((g) => g.id);
  // `n` of `ids`, last episode's left for when too few others fit (with none remembered, the draw as before item 137).
  const draw = (slot: GameSlot, ids: string[], n: number) => {
    const fresh = ids.filter((id) => !repeatsLast(last, slot, id));
    if (fresh.length >= n) return pickWeighted(fresh, weight, n, rand);
    return [...pickWeighted(fresh, weight, fresh.length, rand), ...pickWeighted(ids.filter((id) => !fresh.includes(id)), weight, n - fresh.length, rand)];
  };
  const fetch = draw('fetch', fits('fetch'), 2);
  const counter = draw('counter', fits('counter').filter((id) => !fetch.includes(id)), 1);
  const byId = (id: string) => pool.find((g) => g.id === id)!;
  if (fetch.length < 2 || counter.length < 1) throw new Error('minigames: the pool cannot fill the rooms');
  return [byId(fetch[0]!), byId(fetch[1]!), byId(counter[0]!)];
}
