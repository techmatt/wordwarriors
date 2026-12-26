/**
 * A side trip (item 225): one game at one level, picked by a grown-up in the escape menu (src/menu/gameMenu.ts), with today's cast.
 * Her own episode waits meanwhile, as it stood, and is in her save too (./keep.ts), so a reload on the way does not lose it.
 *
 * What she answers is recorded as ever, marked as a side trip in the try log; the rotations, bags, due words and levels
 * are a copy the store drops at the end (`ProgressStore.aside`), and its draws take nothing from the seeded streams: her next
 * episodes are those she would have had. No Phaser; Episode.ts starts and ends it.
 */

import { FIGHT_BY_ID } from '../../content/battle/fights';
import { CHARACTER_BY_ID, PERSONS, canFace, personOf } from '../../content/battle/roster';
import { FETCH_BY_WORD } from '../../content/phonics/sentences';
import { mayBeVillain } from '../rules/cast';
import { pickLevel, type HelpLevel } from '../rules/difficulty';
import { ownFight } from '../rules/fights';
import { pick } from '../rules/random';
import { progress } from '../state/progress';
import { asideGame, type AsideId } from './asideGames';
import { debugMode, stopDebug } from './debug';
import { castEpisode, drawAside } from './draws';
import { isUnderWay, isWaiting, keepWaiting } from './keep';
import { keepState, putBack, type KeptState } from './kept';
import { asidePlan, countWin, grabPlan, housePlan } from './plans';
import { currentStep, episode, freshProgress, steps, tripOn, type Slot, type Step } from './state';
import type { SceneKey } from '../scenes/keys';

/** The screen she was on: started again as the grown-ups page does it. */
export interface Place {
  key: SceneKey;
  data?: object;
}

let trip: { home: KeptState; back: Place; /** Her episode is in her save for the trip only. */ kept: boolean } | null = null;

export const onSideTrip = (): boolean => trip !== null;

/** Off to `id` at `level` from `back`; from another side trip, still away from where the first began. Returns the side room it is in, if it is one's. */
export function beginTrip(id: AsideId, level: HelpLevel, back: Place): { slot?: Slot } {
  // Minigame debug mode ends first: she comes back to the room it was turned on in.
  const origin = debugMode.on ? stopDebug() : null;
  const from = endTrip() ?? (origin ? { key: origin.key, data: origin.data } : back);
  // Won, on the map to its recap: it counts, a reload on the trip or not.
  if (currentStep().kind === 'victory') countWin();
  const kept = isUnderWay();
  if (kept) keepWaiting();
  trip = { home: keepState(), back: from, kept };
  progress.aside(true);
  drawAside(true);
  pickLevel(level);
  tripOn.now = true;
  Object.assign(episode, freshProgress());
  const { room } = asideGame(id);
  const fight = FIGHT_BY_ID[id.replace(/^fight:/, '')];
  if (room) {
    goTo('house', room.slot === 'counter' ? 2 : 1);
    const plan = asidePlan(room.kind, room.slot);
    // Its other rooms are done, as far as a room asks.
    episode.house.plan = housePlan().map((p) => (p.slot === room.slot ? plan : p));
    return { slot: room.slot };
  }
  if (fight) fightAlone(fight.id);
  else goTo('grab');
  return {};
}

function goTo(kind: Step['kind'], part?: 1 | 2): void {
  episode.stepIndex = steps().findIndex((s) => s.kind === kind && (part === undefined || !('part' in s) || s.part === part));
}

/** The second battle by itself, the one she wins: of style `fight`, with the warm-up's two things in her bag and the counter made. */
function fightAlone(fight: string): void {
  castFor(fight);
  episode.fight = fight;
  goTo('battle', 2);
  episode.fetched = grabPlan().words.filter((w) => FETCH_BY_WORD[w]);
  episode.house.done = ['a', 'b', 'counter'];
  episode.made.item = true;
}

/** Today's cast when the style is one they fight in; else its villain, or for an ally's style (the cook-off) that ally, comes in. */
function castFor(fight: string): void {
  const isTheirs = (villain: string) => ownFight(villain) === fight || CHARACTER_BY_ID[villain]?.storyFight === fight;
  if (isTheirs(episode.villain)) return;
  const villains = PERSONS.map((c) => c.id).filter((v) => mayBeVillain(v) && canFace(episode.hero, v));
  const own = villains.filter(isTheirs);
  if (own.length) {
    const others = own.filter((v) => !episode.ally || personOf(episode.ally) !== v);
    if (others.length) episode.villain = pick(others, Math.random);
    // Her ally has to change sides: another one, then.
    else castEpisode({ villain: pick(own, Math.random) });
    return;
  }
  const ally = PERSONS.find((c) => c.fightNudge?.fight === fight)!.id;
  if (episode.ally === ally && !CHARACTER_BY_ID[episode.villain]?.looks) return;
  // Nobody nudges her mirror twin out of her own fight (src/rules/fights.ts).
  const villain = CHARACTER_BY_ID[episode.villain]?.looks ? pick(villains.filter((v) => !CHARACTER_BY_ID[v]!.looks), Math.random) : episode.villain;
  castEpisode({ ally, villain });
}

/** Home again: her episode as it stood. Where she was, or null when she was not away. */
export function endTrip(): Place | null {
  if (!trip) return null;
  const { home, back, kept } = trip;
  trip = null;
  tripOn.now = false;
  pickLevel(null);
  drawAside(false);
  progress.aside(false);
  putBack(home);
  if (kept) progress.keepWaiting(null);
  return back;
}

/** Has she an episode begun and not won: her own (a side trip or not), or one waiting on the title? */
export const underWay = (): boolean => isWaiting() || isUnderWay(trip?.home.episode);

/** The screen a side trip began on. */
export const tripFrom = (): SceneKey | undefined => trip?.back.key;
/** Left early, a side trip goes to the title: it began there, or no episode is under way. */
export const tripFromTitle = (): boolean => tripFrom() === 'Title' || !underWay();

let sameTitle = false;
/** She comes back from a side trip to the title: it keeps the episode it had drawn. */
export const stayAtTitle = (): void => void (sameTitle = true);
/** Is that why the title opens now? */
export function backAtTitle(): boolean {
  const was = sameTitle;
  sameTitle = false;
  return was;
}
