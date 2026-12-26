/**
 * The episode's cast draw and its remembering, re-exported by Episode.ts:
 * this session's cast options (`?seed=`, `?ally=`
 * and the rest), the cast, quest place, story and line draws, and which of
 * them she meets as her rotations (item 067). No Phaser: unit-tested in
 * tests/unit/episodeDraws.test.ts. The house plan's remembering is
 * `rememberPlan` in `./plans.ts`.
 */

import { FIGHT_BY_ID } from '../../content/battle/fights';
import { CHARACTER_BY_ID, personOf } from '../../content/battle/roster';
import { BEDROOM_BY_ID } from '../../content/house/bedrooms';
import { HOME, PLACE_BY_ID } from '../../content/house/house';
import { questFor } from '../../content/house/quests';
import { ALWAYS_ALLY, ALWAYS_VILLAIN, EPISODE_DEFAULTS } from '../config';
import { BEDROOMS_KEPT, BEDROOM_ROTATION, OWN_ROOM, drawBedroom } from '../rules/bedrooms';
import { DADS, drawCast, type AlwaysCast, type CastOverrides } from '../rules/cast';
import { LOOKS_KEPT, LOOK_ROTATION, DEFAULT_LOOK, drawLook, isLook } from '../rules/looks';
import { seededRand, type Rand } from '../rules/random';
import { drawLines, drawStory, variantKeys, type LineVariants } from '../rules/story';
import { progress } from '../state/progress';
import { helper } from './cast';
import { tauntsSaid } from './lineVariants';
import { episode, freshProgress } from './state';

let castOverrides: CastOverrides = {};
/** The cast's draws (`?seed=`); the fight style draws with it too (`./plans.ts`). */
export let castRand: Rand = Math.random;
/**
 * The house's draws (`?seed=`, its own stream so the cast's stays as it was):
 * rooms, games, words, the warm-up, the pads and the victory scene
 * (`./plans.ts`). Unseeded it calls Math.random late, so the variety
 * simulator's replaced Math.random still reaches it.
 */
export let planRand: Rand = () => Math.random();
/** The bedroom's draw (`?seed=`, a third stream: a room added later shifts nothing else a seed gives). */
let bedroomRand: Rand = () => Math.random();
/** The villain's costume's draw (`?seed=`, a fourth stream, item 219). */
let lookRand: Rand = () => Math.random();
let seeded = false;
let castDefault = !EPISODE_DEFAULTS.randomCast;
/** The villain and the ally every draw gives; `?villain=draw`, `?ally=draw` and the tests of the normal draw (`{}`) empty them. */
let always: AlwaysCast = { villain: ALWAYS_VILLAIN, ally: ALWAYS_ALLY };
let placeOverride: string | null = null;
/** `?bedroom=<id>`: any room, one still waiting for its promoted set included. */
let bedroomOverride: string | null = null;
/** `?look=<id>`: Evil Julia's costume. */
let lookOverride: string | null = null;
/** `?fight=<id>`, read by the fight style's draw (`./plans.ts`). */
export let fightOverride: string | null = null;

/**
 * Fix parts of every episode's cast this session (`?ally=`, `?villain=`,
 * `?form=`, `?primary=`, `?secondary=`, `?seed=`, `?cast=default`,
 * `?place=`, `?bedroom=`, `?look=`: BootScene), then recast the current episode. `?seed=` sets
 * both `rand` (the cast's) and `planRand` (the house's: `seedRands`).
 * Neither is ever put back to unseeded: a seed lasts the session.
 */
export function setCastOptions(o: { overrides?: CastOverrides; rand?: Rand; planRand?: Rand; bedroomRand?: Rand; lookRand?: Rand; fixed?: boolean; always?: AlwaysCast; place?: string | null; fight?: string | null; bedroom?: string | null; look?: string | null }): void {
  if (o.overrides) castOverrides = o.overrides;
  if (o.fight !== undefined) fightOverride = o.fight;
  if (o.rand) {
    castRand = o.rand;
    seeded = true;
  }
  if (o.planRand) planRand = o.planRand;
  if (o.bedroomRand) bedroomRand = o.bedroomRand;
  if (o.lookRand) lookRand = o.lookRand;
  if (o.fixed !== undefined) castDefault = o.fixed;
  if (o.always) always = o.always;
  if (o.place !== undefined) placeOverride = o.place;
  if (o.bedroom !== undefined) bedroomOverride = o.bedroom;
  if (o.look !== undefined) lookOverride = o.look;
  castEpisode();
}

/** `?seed=N`'s streams: the cast's (seededRand(seed)), the house's, the bedroom's and the costume's from seeds of their own, so no draw ever shifts another's. */
export function seedRands(seed: number): { rand: Rand; planRand: Rand; bedroomRand: Rand; lookRand: Rand } {
  return { rand: seededRand(seed), planRand: seededRand((seed ^ 0x5eed5eed) >>> 0), bedroomRand: seededRand((seed ^ 0xbed5bed5) >>> 0), lookRand: seededRand((seed ^ 0x100c100c) >>> 0) };
}

/**
 * Draw this episode's cast (src/rules/cast.ts) and its quest place. `picked`
 * fixes roles for this episode only: the parked pick screens' choices, after
 * which the dads' roles, forms and the quest are drawn around them.
 */
export function castEpisode(picked: CastOverrides = {}): void {
  const fixed: CastOverrides = castDefault
    ? {
        ally: EPISODE_DEFAULTS.ally,
        ...(EPISODE_DEFAULTS.randomVillain ? {} : { villain: EPISODE_DEFAULTS.villain }),
        primary: EPISODE_DEFAULTS.primary,
        secondary: false,
        forms: EPISODE_DEFAULTS.forms,
      }
    : {};
  // A style written for one villain (a story fight, item 107) forces him: `?fight=smaug_story` is Evil Smaug.
  const forced = fightOverride ? FIGHT_BY_ID[fightOverride]?.villain : undefined;
  const overrides: CastOverrides = { ...fixed, ...castOverrides, ...(forced ? { villain: forced } : {}), ...picked };
  // In choice mode too: her villain cards do not outrank a style written for one villain (a dev URL's).
  if (forced && overrides.chosen) overrides.chosen = { ally: overrides.chosen.ally };
  // Nor is he her ally then (item 194: good Smaug is an ally, and `?fight=smaug_story` forces Evil Smaug): the ally is drawn round him.
  if (forced && overrides.chosen?.ally && personOf(overrides.chosen.ally) === personOf(forced)) overrides.chosen = {};
  if (forced && overrides.ally && personOf(overrides.ally) === personOf(forced)) delete overrides.ally;
  // Item 067: her recent allies and each dad's recent forms sit out, as her villains do.
  const recentForms = Object.fromEntries(DADS.map((d) => [d, progress.recentOf(`form_${d}`)]));
  const c = drawCast({ hero: EPISODE_DEFAULTS.hero, recent: progress.recentOf('villain'), recentAllies: progress.recentOf('ally'), recentForms, always, overrides }, castRand);
  const byRole = (d: string) => [overrides.ally, overrides.villain, overrides.hero].some((id) => id && personOf(id) === d);
  const villainDrawn = !overrides.villain && !overrides.chosen?.villain;
  drawnFreely = { villain: villainDrawn && !always.villain, ally: overrides.ally === undefined && !overrides.chosen?.ally && !always.ally, forms: DADS.filter((d) => !overrides.forms?.[d] && !byRole(d)), variants: !castDefault, bedroom: true, look: true };
  episode.hero = c.hero;
  episode.ally = c.ally;
  episode.villain = c.villain;
  episode.villainWasRandom = villainDrawn;
  episode.primary = c.primary;
  episode.secondary = c.secondary;
  // The hero cannot also be the ally (she would give herself the gift word).
  if (episode.ally && personOf(episode.ally) === personOf(episode.hero)) episode.ally = null;
  episode.place = placeOverride && (placeOverride === HOME || PLACE_BY_ID[placeOverride]) ? placeOverride : questFor(helper()).place;
  // The room she wakes up in (item 215), whoever the cast is. In choice mode it stays the one she is in, or was in when it began.
  const forcedRoom = bedroomOverride && BEDROOM_BY_ID[bedroomOverride] ? bedroomOverride : castDefault ? OWN_ROOM : null;
  drawnFreely.bedroom = !forcedRoom;
  if (forcedRoom) episode.bedroom = forcedRoom;
  else if (!episode.choice) episode.bedroom = drawBedroom(progress.recentOf(BEDROOM_ROTATION), bedroomRand);
  // The costume a villain with several wears (item 219), drawn whoever the villain is: choice mode's card shows it, so its recasts keep it.
  const forcedLook = isLook(lookOverride) ? lookOverride : castDefault ? DEFAULT_LOOK : null;
  drawnFreely.look = !forcedLook;
  if (forcedLook) episode.look = forcedLook;
  else if (!episode.choice && picked.villain === undefined) episode.look = drawLook(progress.recentOf(LOOK_ROTATION), lookRand);
  episode.fight = null;
  // The helper's quest line and hub scene (item 037): after the cast, so the
  // story draws never change which cast a seed gives; the default cast always plays the first.
  // Her recent variants of each sit out (item 067).
  const recentVariants = (key: string) => progress.recentOf(key).map(Number);
  episode.story = drawStory(helper(), castRand, castDefault, recentVariants);
  // The wake-up and the villain's lines (item 040): after the story, so a seed's story is unchanged.
  episode.lines = drawLines(episode.villain, castRand, castDefault, recentVariants);
}

/**
 * Choice mode (item 174): she chose the ally (a person). Everything else is
 * drawn around her pick, the villain too until she chooses one, so the episode
 * is whole at every step (F2 can leave here). `rememberCast` leaves her picks
 * out of her rotations, so the next normal episode draws as if she had not
 * chosen; a dad's form is the draw's, not hers, and is remembered as ever.
 */
export function chooseAlly(person: string): void {
  recastChoice({ ally: person });
}

/** Choice mode (item 174): she chose the villain (a person), the last pick. */
export function chooseVillain(person: string): void {
  recastChoice({ ...(episode.ally ? { ally: personOf(episode.ally) } : {}), villain: person });
}

/** Cast her picks, and start the episode's draws afresh for that cast, still in choice mode at this step. */
function recastChoice(chosen: NonNullable<CastOverrides['chosen']>): void {
  const { stepIndex } = episode;
  castEpisode({ chosen });
  Object.assign(episode, freshProgress(), { choice: true, stepIndex });
}

/** What the last cast draw chose freely (item 067), so only that is remembered: an override, the default cast, `ALWAYS_VILLAIN` or `ALWAYS_ALLY` is not her rotation. */
let drawnFreely: { villain: boolean; ally: boolean; forms: string[]; variants: boolean; bedroom: boolean; look: boolean } = { villain: false, ally: false, forms: [], variants: false, bedroom: false, look: false };

/** Whether this episode's cast and its house plan have been remembered (item 067): once each per episode (the plan's in `./plans.ts`). */
export const remembered = { cast: false, plan: false };

/** What the draws know of the episode beside `episode` itself: what of it is remembered, and what was drawn freely. */
export type DrawsMemory = typeof remembered & { free: typeof drawnFreely };
export const drawsMemory = (): DrawsMemory => structuredClone({ ...remembered, free: drawnFreely });
export function restoreDraws({ free, ...was }: DrawsMemory): void {
  Object.assign(remembered, was);
  drawnFreely = structuredClone(free);
}

/** The streams `?seed=` set, while a side trip draws with none of them. */
let streams: { castRand: Rand; planRand: Rand; bedroomRand: Rand; lookRand: Rand } | null = null;

/** A side trip's draws (item 225) take nothing from the seeded streams: the next episodes are those they would have been. */
export function drawAside(on: boolean): void {
  if (on === (streams !== null)) return;
  if (on) {
    streams = { castRand, planRand, bedroomRand, lookRand };
    castRand = planRand = bedroomRand = lookRand = () => Math.random();
  } else {
    ({ castRand, planRand, bedroomRand, lookRand } = streams!);
    streams = null;
  }
}

/** Does the URL name the episode's cast, place or seed? Then an episode she left waiting is not brought back over it. */
export const episodeNamed = (): boolean => Object.keys(castOverrides).length > 0 || seeded || [placeOverride, bedroomOverride, lookOverride, fightOverride].some(Boolean);

/**
 * Remember this episode's cast and story picks across episodes (item 067),
 * as she walks into the bedroom: the cast is drawn more often than episodes
 * are played (at boot, at the title, after the parked pick screens). The bedroom, the villain and her costume, the ally, each dad's form she meets, the quest line, hub scene and
 * line variants.
 */
export function rememberCast(): void {
  if (remembered.cast) return;
  remembered.cast = true;
  beforeCast = progress.recentCopy();
  if (drawnFreely.villain) progress.villainMet(personOf(episode.villain));
  if (drawnFreely.bedroom) progress.remember(BEDROOM_ROTATION, episode.bedroom, BEDROOMS_KEPT);
  // Met only when the villain is one who changes.
  if (drawnFreely.look && CHARACTER_BY_ID[episode.villain]?.looks) progress.remember(LOOK_ROTATION, episode.look, LOOKS_KEPT);
  if (drawnFreely.ally && episode.ally) progress.remember('ally', personOf(episode.ally));
  const roles = [episode.primary, episode.secondary, episode.ally, episode.villain];
  for (const dad of drawnFreely.forms) {
    const form = roles.find((id) => id && personOf(id) === dad);
    if (form) progress.remember(`form_${dad}`, form);
  }
  if (!drawnFreely.variants) return;
  const k = variantKeys(helper(), episode.villain);
  progress.remember(k.quest, String(episode.story.quest));
  progress.remember(k.scene, String(episode.story.scene));
  for (const key of Object.keys(episode.lines) as (keyof LineVariants)[]) progress.remember(k[key], String(episode.lines[key]));
}

/** Her rotations as `rememberCast` found them, for `forgetCast`. */
let beforeCast: ReturnType<typeof progress.recentCopy> | null = null;

/**
 * The episode she walked into is not played after all (item 174: Dad's 2 in the
 * bedroom turns choice mode on): its cast and its plan, drawn early there, go
 * back out of her rotations.
 */
export function forgetCast(): void {
  if (remembered.cast && beforeCast) progress.restoreRecent(beforeCast);
}

/** Those rotations for an episode kept across a reload in the bedroom (item 225, ./keep.ts), and back. */
export const castBefore = (): Record<string, string[]> | undefined => beforeCast?.recent;
export const bringCastBefore = (recent: Record<string, string[]> | undefined): void => void (beforeCast = recent ? { ...progress.recentCopy(), recent } : null);

/** A new episode: a fresh cast and start state, nothing remembered yet. */
export function resetEpisode(): void {
  castEpisode();
  Object.assign(episode, freshProgress());
  // Last episode's taunt counts go too (item 088): a jump or an F2 past the bedroom, which clears them as well, kept them.
  tauntsSaid.clear();
  remembered.cast = false;
  remembered.plan = false;
}
