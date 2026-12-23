/**
 * How both simulators (`simulate.ts`, `fromSave.ts`) answer for her: what the
 * scenes record for a word read in a room and for the battle's pads. `right`
 * says whether she reads a word right first time; it is asked once a word, in
 * order, so a seed replays.
 */

import type { MoveChoicePlan } from '../../src/rules/moves';
import { progress } from '../../src/state/progress';

type Right = (word: string) => boolean;

/** Every word read in a room, as SideRoom's recordRead (of a Shape-Shifter, its read beats only). */
export function answerReads(words: readonly string[], right: Right): void {
  for (const w of words) {
    const ok = right(w);
    progress.record('words', w, ok, ok ? 0 : 1);
    if (ok) progress.takeFromBag(w);
    else progress.returnToBag(w);
  }
}

/** The battle's pads, as BattleScene records them. */
export function answerPads(choices: readonly MoveChoicePlan[], right: Right): void {
  for (const c of choices) {
    const ok = right(c.right);
    progress.record('words', c.right, ok, ok ? 0 : 1);
    if (ok) progress.takeFromBag(c.right, 'moves');
    else progress.returnToBag(c.right, 'moves');
    for (const w of c.words) if (w !== c.right) progress.takeFromBag(w, 'pads');
  }
}
