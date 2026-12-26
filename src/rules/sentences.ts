/**
 * The sentence game's word rules: a room's other pictures (`distractors`)
 * and when a frame is solid. Pure: no Phaser, unit-tested. Planning the episode's
 * rooms and drawing their key words is src/rules/rooms.ts.
 */

import { lookalikesOf } from '../../content/phonics/sentences';
import { SENTENCE_SOLID } from '../config';
import type { ProgressStore } from '../state/ProgressStore';
import { BAG_WORDS, distractorsFor } from './bank';
import type { Rand } from './random';
import { pickedLevel, rampsAdvance } from './difficulty';

/**
 * Two picture words for the room's other objects: not the key word, not a
 * look-alike of it (LOOKALIKES), and nothing in `avoid` (the sentence's own
 * words, so no CAN picture under WE CAN USE THE). Chosen for reading (`distractorsFor`): while
 * the key word is new neither starts with its first sound, her strongest
 * clue and all the hint gives for a non-decodable word (no MAP beside the
 * MOP); once it is firm one shares its first sound or its rime (CAT beside
 * HAT), so the start is not enough. If a rule leaves too few, it gives way.
 */
export function distractors(store: ProgressStore, key: string, rand: Rand = Math.random, n = 2, avoid: string[] = []): string[] {
  return distractorsFor(store, key, BAG_WORDS, n, rand, [...lookalikesOf(key), ...avoid]);
}

/**
 * Does a frame's listening pass get skipped? Only above base difficulty
 * (item 067: no ramp steps up by itself), and only once it is solid.
 */
export function skipsListening(store: ProgressStore, frameId: string): boolean {
  return rampsAdvance() && (pickedLevel() !== null || frameIsSolid(store, frameId));
}

/** Is a frame solid (SENTENCE_SOLID in config)? Recorded for the grown-ups page; `skipsListening` is what the room asks. */
export function frameIsSolid(store: ProgressStore, frameId: string, rule = SENTENCE_SOLID): boolean {
  const s = store.stat('frames', frameId);
  if (s.seen < rule.tries) return false;
  const last = s.recent.slice(-rule.lastRight);
  return last.length === rule.lastRight && last.every(Boolean);
}
