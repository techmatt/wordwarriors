/**
 * Her episode kept in her save while one game is played by itself (item 225, ./sideTrip.ts), so that a reload meanwhile
 * does not lose it: the title has it waiting, and green there goes on from the start of its step. Only then: a reload in
 * her own episode starts a new one, as ever. No Phaser.
 *
 * What a save holds is looked over before it is used: one this build cannot play (somebody or some room no longer in
 * the game, a word gone from the bank) gives way to a new episode.
 */

import { FIGHT_BY_ID } from '../../content/battle/fights';
import { CHARACTER_BY_ID, VILLAIN_BY_ID } from '../../content/battle/roster';
import { BEDROOM_BY_ID } from '../../content/house/bedrooms';
import { ENDING_BY_ID } from '../../content/house/endings';
import { HOME, PLACE_BY_ID, SIDE_ROOM_BY_ID } from '../../content/house/house';
import { BANK_BY_WORD } from '../../content/phonics/bank';
import { LITTLE_BY_WORD } from '../../content/phonics/little';
import { MINIGAME_BY_ID } from '../rules/minigames';
import { progress } from '../state/progress';
import { bringCastBefore, castBefore, episodeNamed, resetEpisode } from './draws';
import { keepState, putBack, type KeptState } from './kept';
import { currentStep, episode, type EpisodeState, type Step } from './state';

/** The steps of an episode she has begun and not won. */
const UNDER_WAY: readonly Step['kind'][] = ['bedroom', 'grab', 'house', 'battle'];
export const isUnderWay = (e: EpisodeState = episode): boolean => UNDER_WAY.includes(currentStep(e).kind);

/** The kept episode is the one on the title, and green there goes on with it. */
let waiting = false;
export const isWaiting = (): boolean => waiting;

/** As her save has it: `before`, only in the bedroom, are her rotations without its cast, which Dad's 2 there gives back. */
interface Waiting extends KeptState {
  before?: Record<string, string[]>;
}

/** Keep the episode as it stands. */
export function keepWaiting(): void {
  const before = currentStep().kind === 'bedroom' ? castBefore() : undefined;
  progress.keepWaiting({ ...keepState(), ...(before ? { before } : {}) } satisfies Waiting);
}

/** Nothing to come back to any more. */
export function dropWaiting(): void {
  waiting = false;
  progress.keepWaiting(null);
}

/** The title opens: is there an episode waiting in her save? Then it is this one, with its cast. False: there is none, or the URL names another. */
export function resumeWaiting(): boolean {
  const kept = episodeNamed() ? null : playable(progress.waiting);
  waiting = kept !== null;
  if (!kept) return false;
  putBack(kept);
  episode.stepIndex = 0;
  return true;
}

/** Green on the title: the waiting episode, at its step. False when none waits: a new one starts. */
export function goOn(): boolean {
  if (!waiting) return false;
  // As her save has it now: it may have been erased meanwhile, or gone on with in another tab.
  const kept = playable(progress.waiting);
  dropWaiting();
  if (kept) {
    const { before, ...was } = kept;
    putBack(was);
    bringCastBefore(before);
  } else resetEpisode();
  return kept !== null;
}

const someone = (id: string | null): boolean => id === null || Boolean(CHARACTER_BY_ID[id]);
const words = (list: readonly string[]): boolean => list.every((w) => Boolean(BANK_BY_WORD[w] ?? LITTLE_BY_WORD[w]));

/**
 * What of a kept episode must hold for this build to play it, field by field: a new field of the episode has to say
 * here how it is looked over, or that it needs none.
 */
const HOLDS: Readonly<Record<keyof EpisodeState, 'any' | ((e: EpisodeState) => unknown)>> = {
  hero: (e) => CHARACTER_BY_ID[e.hero],
  ally: (e) => someone(e.ally),
  villain: (e) => VILLAIN_BY_ID[e.villain],
  villainWasRandom: 'any',
  // One that is gone: her first (`wornLook`).
  look: 'any',
  primary: (e) => someone(e.primary),
  secondary: (e) => someone(e.secondary),
  place: (e) => e.place === HOME || PLACE_BY_ID[e.place],
  bedroom: (e) => BEDROOM_BY_ID[e.bedroom],
  prep: 'any',
  made: (e) => e.made,
  read: (e) => words(e.read),
  fetched: (e) => words(e.fetched),
  gift: (e) => e.gift === null || words([e.gift]),
  charged: (e) => !e.charged || words(e.charged.spells.map((s) => s.word)),
  moves: (e) => !e.moves || [...e.moves.part1, ...e.moves.part2].every((c) => words(c.words)),
  house: (e) => Array.isArray(e.house.done) && (e.house.plan ?? []).every((p) => MINIGAME_BY_ID[p.game]?.scene === p.scene && SIDE_ROOM_BY_ID[p.room] && words(p.fetches)),
  grab: (e) => !e.grab || words([...e.grab.words, ...e.grab.objects]),
  ending: (e) => e.ending === null || ENDING_BY_ID[e.ending],
  endingCounted: 'any',
  fight: (e) => e.fight === null || FIGHT_BY_ID[e.fight],
  story: (e) => e.story,
  lines: (e) => e.lines,
  choice: 'any',
  stepIndex: (e) => isUnderWay(e),
};

/** `raw` as an episode this build can play, or null. */
function playable(raw: unknown): Waiting | null {
  try {
    const kept = raw as Waiting | null;
    return kept?.draws && Array.isArray(kept.taunts) && Object.values(HOLDS).every((holds) => holds === 'any' || holds(kept.episode)) ? kept : null;
  } catch {
    return null;
  }
}
