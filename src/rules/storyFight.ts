/**
 * A story fight's move choices (item 107), planned once per episode like the
 * brawl's (src/rules/moves.ts) and handed out through the same `MovePlan`, so
 * the attic's counter word, the art needs and the misses record work as they
 * always have. Pure: story data, the word bank and the progress store.
 *
 * Each pad beat (`padBeats`: a `pad` or `dodgePads` input; the finale's is the finishing move) is one choice, in
 * story order. Its right word makes sense against what the villain just did:
 * drawn from the beat's `answers` out of her move bag by the bank's weighting
 * (`drawMove`: shaky and fresh words first; with none of them left in the
 * bag, by the weighting alone, never refilling the bag mid-round), never a
 * word already right this episode; a missed word due back (M93) goes first where it is an answer;
 * `gift` is the hub's gift word. Its wrong pads are any other move
 * words (`padChoice`, as the brawl's), but never another of the beat's sensible answers,
 * so only one pad on the floor makes sense. The last pad beat asks for a little word
 * (item 206, `littleChoice`): her hero's ultimate answers whatever he did.
 *
 * Not the episode's story variants (the quest line and hub scene,
 * `episode.story`): those are src/rules/story.ts.
 */

import { MOVE_WORDS } from '../../content/battle/roster';
import { padBeats } from '../../content/battle/stories/index';
import type { StoryScript } from '../../content/battle/stories/types';
import type { ProgressStore } from '../state/ProgressStore';
import { drawWords } from './bank';
import { drawMove, littleChoice, padChoice, padWeights, type MoveChoicePlan, type MoveInput, type MovePlan } from './moves';
import type { Rand } from './random';

/** The move words a story fight's choices can ask for: every pad beat's answers but the last's (a little word's). */
export function storyAnswers(story: StoryScript): string[] {
  const beats = [...padBeats(story, 1), ...padBeats(story, 2)].slice(0, -1);
  return beats.flatMap(({ input }) => ((input?.kind === 'pad' || input?.kind === 'dodgePads') && input.answers !== 'gift' ? input.answers : [])).filter((w) => MOVE_WORDS.includes(w));
}

export function planStoryMoves(store: ProgressStore, story: StoryScript, input: MoveInput, rand: Rand = Math.random): MovePlan {
  const gift = input.gift;
  const beats = [...padBeats(story, 1), ...padBeats(story, 2)];
  const padWeight = padWeights(store, beats.length * 2);
  const rights: string[] = [];
  const shown = new Set<string>();
  const choice = (answers: string[] | 'gift'): MoveChoicePlan | null => {
    let right: string;
    const sensible = answers === 'gift' ? (gift ? [gift] : []) : answers.filter((w) => MOVE_WORDS.includes(w));
    if (answers === 'gift' && gift) right = gift;
    else {
      // A sensible answer not yet right this episode; with none left, any of them; failing that, any move word.
      const fresh = sensible.filter((w) => !rights.includes(w));
      const eligible = fresh.length ? fresh : sensible.length ? sensible : MOVE_WORDS.filter((w) => !rights.includes(w));
      if (!eligible.length) return null;
      // From the bag when one of them is still in it; else by the bank's weighting alone, so a
      // beat's few answers being spent never refills her whole move bag mid-round.
      // (A bag with no round yet starts one, as the brawl's first draw does.)
      const bag = store.bag('moves');
      const inBag = new Set(bag.left);
      const bagged = eligible.filter((w) => inBag.has(w));
      if (input.due && fresh.includes(input.due)) right = input.due;
      else if (bagged.length) right = drawMove(store, bagged, rand, rights);
      else if (!bag.round) right = drawMove(store, eligible, rand, rights);
      else right = drawWords(store, eligible, 1, rand)[0]!;
    }
    rights.push(right);
    const pool = MOVE_WORDS.filter((w) => w === right || !sensible.includes(w));
    return padChoice(store, right, pool, shown, padWeight, input, rand);
  };
  const part = (p: 1 | 2): MoveChoicePlan[] =>
    padBeats(story, p)
      .map((b) => b === beats.at(-1) ? littleChoice(store, input, rand) : choice(b.input!.kind === 'pad' || b.input!.kind === 'dodgePads' ? b.input!.answers : []))
      .filter((c): c is MoveChoicePlan => !!c && c.words.length >= 2);
  return { part1: part(1), part2: part(2) };
}
