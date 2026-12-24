/**
 * Which bedroom an episode opens in (item 215). Pure: no Phaser, unit-tested
 * (tests/unit/bedrooms.test.ts).
 *
 * Any room comes with any ally: the cast has no say. Never the same room twice
 * running; a room she has never woken up in first, so a new one comes soon;
 * then the one she has gone longest without.
 */

import type { BedroomLook } from '../../content/house/bedroomAt';
import { BEDROOM_LOOKS } from '../../content/house/bedroomLooks';
import { BEDROOMS } from '../../content/house/bedrooms';
import { pick, type Rand } from './random';

/** Her rotation's name in the store's `recent`. */
export const BEDROOM_ROTATION = 'bedroom';
/** How many of her last rooms are remembered: all of them, whatever is added. */
export const BEDROOMS_KEPT = Math.max(24, BEDROOMS.length);
/** Her own room: the default episode's, and the one a save from before the magic rooms has just been in. */
export const OWN_ROOM = 'julia';

/** The rooms episodes draw from: her own, and each magic room whose set has been promoted (`art:bedroom`). */
export const liveBedrooms = (looks: Record<string, BedroomLook> = BEDROOM_LOOKS): string[] => BEDROOMS.filter((b) => !b.show || looks[b.id]?.picked).map((b) => b.id);

/** The next room, from her last ones (`recent`, newest last). `rand` is asked only to choose among rooms she has never had. */
export function drawBedroom(recent: readonly string[], rand: Rand, live: readonly string[] = liveBedrooms()): string {
  const met = recent.length ? recent : [OWN_ROOM];
  const pool = live.filter((id) => id !== met[met.length - 1]);
  if (!pool.length) return live[0] ?? OWN_ROOM;
  const never = pool.filter((id) => !met.includes(id));
  if (never.length) return never.length === 1 ? never[0]! : pick(never, rand);
  return pool.reduce((a, b) => (met.lastIndexOf(b) < met.lastIndexOf(a) ? b : a));
}
