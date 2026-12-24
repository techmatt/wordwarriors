/**
 * Which costume a villain with several wears this episode (item 219: Evil
 * Julia). Pure: no Phaser, unit-tested (tests/unit/looks.test.ts).
 *
 * The one drawn is hers round the house, on her cards and as each battle
 * starts; her fight goes through them all (`lookOrder`). Every one comes up
 * before any comes back.
 */

import { CHARACTER_BY_ID, ROSTER } from '../../content/battle/roster';
import type { VillainLook } from '../../content/battle/types';
import { pick, type Rand } from './random';
import { fresh } from './recent';

/** Her rotation's name in the store's `recent`. */
export const LOOK_ROTATION = 'look';

const LOOKS: readonly string[] = ROSTER.flatMap((c) => (c.looks ?? []).map((l) => l.id));

/** The default episode's, and a new save's. */
export const DEFAULT_LOOK = LOOKS[0] ?? '';
/** How many of her last looks sit out: all but one, so they go round. */
export const LOOKS_KEPT = Math.max(1, LOOKS.length - 1);

export const isLook = (id: string | null | undefined): id is string => Boolean(id && LOOKS.includes(id));

/** The next costume, from her last ones (`recent`, newest last). */
export function drawLook(recent: readonly string[], rand: Rand): string {
  return pick(fresh(LOOKS, recent, 1), rand);
}

/** The costume `villain` wears when `look` is this episode's; undefined for a villain with only one picture. */
export function wornLook(villain: string, look: string): VillainLook | undefined {
  const looks = CHARACTER_BY_ID[villain]?.looks;
  return looks?.find((l) => l.id === look) ?? looks?.[0];
}

/** Her costumes in the order her fight goes through them, `look` first. */
export function lookOrder(villain: string, look: string): VillainLook[] {
  const looks = CHARACTER_BY_ID[villain]?.looks ?? [];
  const at = Math.max(0, looks.findIndex((l) => l.id === look));
  return [...looks.slice(at), ...looks.slice(0, at)];
}
