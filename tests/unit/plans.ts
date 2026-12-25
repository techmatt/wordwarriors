/**
 * The sentence rooms' plans, for tests about the sentence game: the episode's
 * plans drawn from the sentence game alone (no word machine), so every room
 * has a sentence. A run of drawn episodes on a seed (`withDrawnCast`), and the
 * default episode at home as `episodePlans` takes it (`houseInput`).
 */

import { EPISODE_DEFAULTS } from '../../src/config';
import { setCastOptions } from '../../src/episode/draws';
import { SENTENCE_GAMES } from '../../src/rules/minigames';
import { seededRand, type Rand } from '../../src/rules/random';
import { episodePlans, type EpisodeInput, type RoomPlan, type SentencePlan } from '../../src/rules/rooms';
import { progress } from '../../src/state/progress';
import type { ProgressStore } from '../../src/state/ProgressStore';

/** `fn` on a fresh store with the cast drawn and every draw (Math.random too) from `seed`; all put back after. */
export function withDrawnCast(seed: number, overrides: Parameters<typeof setCastOptions>[0]['overrides'], fn: () => void): void {
  const random = Math.random;
  Math.random = seededRand(seed);
  try {
    progress.reset();
    setCastOptions({ fixed: false, always: '', rand: Math.random, overrides });
    fn();
  } finally {
    Math.random = random;
    setCastOptions({ overrides: {}, fixed: !EPISODE_DEFAULTS.randomCast });
  }
}

/** The default cast's episode at home, ZAP its gift; `over` is what a test changes. */
export const houseInput = (over: Partial<EpisodeInput> = {}): EpisodeInput => ({ fill: { villain: 'tiamat', helper: 'ellie', hero: 'julia' }, gift: 'zap', rooms: ['kitchen', 'garage'], counterRoom: 'attic', ...over });

/** A room's plan as the sentence game's (the live sentence room narrows its own with `sidePlan`). */
function asSentence(plan: RoomPlan): SentencePlan {
  if (plan.kind !== 'sentence') throw new Error(`room ${plan.slot} plays ${plan.game}, not the sentence game`);
  return plan;
}

export function sentencePlans(store: ProgressStore, input: EpisodeInput, rand?: Rand): [SentencePlan, SentencePlan, SentencePlan] {
  return episodePlans(store, { pool: SENTENCE_GAMES, ...input }, rand).map(asSentence) as [SentencePlan, SentencePlan, SentencePlan];
}
