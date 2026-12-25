/**
 * How both simulators (`simulate.ts`, `fromSave.ts`) answer for her: what the
 * scenes record for a word read in a room and for the battle's pads. `right`
 * says whether she reads a word right first time; it is asked once a word, in
 * order, so a seed replays.
 */

import { VARIETY } from '../../src/config';
import { recordRead } from '../../src/rules/bank';
import { chargeRunes } from '../../src/rules/charge';
import { bagBeats, fightStyle, housePlan, throwPlan } from '../../src/episode/plans';
import { episode } from '../../src/episode/state';
import { STORY_BY_ID } from '../../content/battle/stories/index';
import type { MoveChoicePlan } from '../../src/rules/moves';
import { NO_BAG_COPY } from '../../content/phonics/sentences';
import { saidOnly, sentenceRounds, type RoomPlan, type SentencePlan } from '../../src/rules/rooms';
import type { ShifterLink } from '../../src/rules/shifter';
import { progress } from '../../src/state/progress';
import type { GameTag } from '../../src/state/tries';

type Right = (word: string) => boolean;

/** The tag a room's reads carry in the try log. */
export const readTag = (p: RoomPlan): GameTag => (p.kind === 'shifter' ? 'shifter_read' : p.kind === 'machine' ? 'machine' : p.kind === 'rhyme' ? 'rhyme' : 'bridge');

/** Every word read in a room, as SideRoom's recordRead (of a Shape-Shifter, its read beats only). */
export function answerReads(words: readonly string[], right: Right, game: GameTag): void {
  for (const w of words) {
    const ok = right(w);
    recordRead(progress, w, ok, ok ? 0 : 1, game);
  }
}

/**
 * A sentence room (item 207), as SentenceRoom records it: each gap's little word, and each last word she
 * read herself (not a side room's beside a gap, which is said to her). Returns the last words read.
 */
export function answerSentences(p: SentencePlan, right: Right, frame: () => boolean): string[] {
  const reads: string[] = [];
  for (const r of sentenceRounds(p)) {
    if (r.gap) {
      const ok = right(r.gap.right);
      progress.record('little', r.gap.right, ok, ok ? 0 : 1, p.slot === 'counter' ? 'little_attic' : 'little_sentence');
    }
    if (saidOnly(p, r)) continue;
    reads.push(r.sentence.key);
    progress.record('frames', r.sentence.frame, frame(), 0);
  }
  answerReads(reads, right, p.slot === 'counter' ? 'attic' : 'sentence');
  return reads;
}

/** Charge the Spell's sounds and words: modelled, never judged (item 207). */
export function modelCharge(p: Extract<RoomPlan, { kind: 'charge' }>): void {
  for (const r of chargeRunes(p.charge)) progress.model('sounds', r);
  for (const w of p.fetches) progress.model('words', w);
}

/** A Shape-Shifter's fix beats, as ShifterRoom's recordFixed: a fixed word is spelling, no read, but leans back like one. */
export function answerFixed(links: readonly ShifterLink[], right: Right): void {
  for (const l of links) {
    if (l.beat !== 'fix') continue;
    const ok = right(l.to);
    progress.record('spelling', l.to, ok, ok ? 0 : 1, 'shifter_fix');
    if (ok) progress.remember('words', l.to, VARIETY.words);
  }
}

/** The battle's pads, as BattleScene records them. */
export function answerPads(choices: readonly MoveChoicePlan[], right: Right): void {
  for (const c of choices) {
    const ok = right(c.right);
    if (c.little) {
      progress.record('little', c.right, ok, ok ? 0 : 1, 'little_battle');
      continue;
    }
    recordRead(progress, c.right, ok, ok ? 0 : 1, 'move', 'moves');
    for (const w of c.words) if (w !== c.right) progress.takeFromBag(w, 'pads');
  }
}

/**
 * Both battle parts' throws out of her bag (item 209), as BattleScene records them: the bag holds the entry hall's
 * things and the two side rooms'; a word charged for part 1 is thrown after its runes there, unasked;
 * a story fight throws only where its script opens the bag. Returns the words read.
 */
export function answerThrows(right: Right): string[] {
  const rooms = housePlan().filter((p) => p.slot !== 'counter');
  episode.fetched = [...(episode.grab?.words ?? []), ...rooms.flatMap((p) => p.fetches)].filter((w) => !NO_BAG_COPY.has(w));
  const charge = rooms.find((p) => p.kind === 'charge');
  episode.charged = charge ? { spells: charge.fetches.map((word) => ({ word, runes: [] })), part: 1 } : null;
  const story = STORY_BY_ID[fightStyle().story ?? ''];
  const opens = (part: 1 | 2) => !story || (part === 1 ? story.part1 : story.part2).some((b) => b.kind === 'fetched' && b.all);
  return ([1, 2] as const).filter(opens).flatMap((part) => {
    // Drawn as each part opens, on what part 1 recorded.
    const words = throwPlan(part, bagBeats(part)).map((t) => t.right);
    answerReads(words, right, 'throw');
    return words;
  });
}
