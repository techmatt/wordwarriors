/**
 * What she knows: per letter sound and per word, saved in localStorage.
 *
 * Versioned JSON under one key. A newer or unreadable blob is set aside (kept
 * under a backup key, never deleted) and a fresh store starts, because losing
 * the parent screen's history is better than a game that will not boot.
 *
 * Two horizons per item: `lifetime` (since the first episode) and `session`
 * (this page load), so the parent screen can show "today" next to "ever".
 *
 * Pure: no Phaser, no DOM beyond an injectable Storage, so the unit tests run
 * it under Node with a fake storage.
 */

import { LITTLE, NEW_FIRST, SHAKINESS, VARIETY } from '../config';
import { RECENT, day } from './saveFile';
import { logTry, type GameTag, type TryLog } from './tries';

export const STORE_KEY = 'wordwarriors.progress';
export const STORE_VERSION = 1;

export interface Stat {
  seen: number;
  right: number;
  /** Wrong tries (a round can have several before the right one). */
  wrong: number;
  /** Rolling record of the last few first tries: true = right first time. */
  recent: boolean[];
  last: number;
  /**
   * Said with the helper, not read by her (Charge the Spell, always: nobody
   * judges it, item 207). Counted apart: seen, right, wrong and recent (so
   * shakiness and the bags) never see it. Absent in an older blob.
   */
  modelled?: number;
}

export interface ProgressData {
  version: number;
  sounds: Record<string, Stat>;
  words: Record<string, Stat>;
  /** The little words (item 206: THEY, WAS), heard and found written: no bank words, so apart from `words`. */
  little: Record<string, Stat>;
  /** Spelling is writing, not reading: its keystroke slips are kept apart. */
  spelling: Record<string, Stat>;
  /** Sentence frames (`we_can_use_the`): first-try answers, for skipping the listening pass. */
  frames: Record<string, Stat>;
  /** The word machine (item 026): word families by rime (`at`) and first sounds by letter (`b`), first-try builds. */
  rimes: Record<string, Stat>;
  onsets: Record<string, Stat>;
  /**
   * The home warm-up (item 033): per word, first-try grabs. A grab is exposure,
   * not a read: it never touches `words` or the word bag.
   */
  grabs: Record<string, Stat>;
  /** The warm-up's ramp level per word (1 and 2 sounds with the letters, 3 sounds; amendment 1549; no names since item 137); absent = GRAB.startLevel. */
  grabLevels: Record<string, number>;
  /**
   * The Stretchy Bridge (item 054): per word, its help level (1 the stones
   * sound themselves, 2 silent until a hint or a wrong picture, 3 silent, with
   * no hint, until a wrong picture); absent = BRIDGE.startLevel. Her
   * reads there are recorded under `words`.
   */
  bridgeLevels: Record<string, number>;
  /**
   * The Shape-Shifter (item 096): per word, its help level (1 the changed
   * letter lit and the stones sounding as she comes near, 2 lit but silent,
   * 3 nothing lit); absent = SHIFTER.startLevel. Her reads are under `words`.
   */
  shifterLevels?: Record<string, number>;
  /**
   * The rhyme room (item 139): per word, its help level (1 the helper sounds
   * the printed word out unasked, 2 and 3 only on yellow); absent =
   * RHYME.startLevel. Her reads are under `words`, the family under `rimes`.
   */
  rhymeLevels?: Record<string, number>;
  /** Her word bag: the sentence key words drawn without replacement (item 015). */
  bag: WordBag;
  /** The bag words the game had when `bag` was last topped up (`topUpBag`); `'legacy'` for a blob from before item 035. */
  bagKnown?: string[] | 'legacy';
  /** Her move bag: the battle's move words, drawn the same way (item 018). */
  moveBag: WordBag;
  /** The wrong move pads (item 038): a word leaves when a choice has shown it, so they rotate across episodes. */
  padBag: WordBag;
  episodes: number;
  /** The words she missed and has not read again (M93): the count of episodes by which each is due back (`dueWords`, src/rules/bank.ts). */
  due?: Record<string, number>;
  /** The little words she missed: the count of episodes by which each is asked for again (item 224, `owedLittle` in src/rules/little.ts). A right first try takes it out. */
  littleDue?: Record<string, number>;
  /** Every first try since item 224, by day and the game it was in (src/state/tries.ts). An older try has no game and is not here. */
  tries?: TryLog;
  /**
   * Rotations remembered across episodes (item 067), per kind, newest last:
   * `villain` (persons, the last VILLAINS_KEPT), `ally`, `form_<dad>`, `rooms`,
   * `games`, `phonics` (the last phonics game played), `quest_<helper>`,
   * `scene_<helper>`, `line_<key>` (the story's line variants, src/rules/story.ts),
   * `line:<key>` (a narrator line's variant round, item 087,
   * src/episode/lineVariants.ts: a colon, not an underscore), `ending`;
   * `words` her latest right-first-time reads (VARIETY.words), which the
   * bank's draws lean away from. `rememberPlan` (src/episode/plans.ts) also
   * keeps `chains` (the Shape-Shifter's chains, CHAINS_KEPT), `shifter_door`
   * (whether door b had the Shape-Shifter), `story_fight_<person>` (whether a
   * drawn villain played their story fight, `storyKey`), `last_episode_words`
   * (`LAST_READ`, src/rules/recent.ts: every word the episode had her read),
   * `last_games` (`LAST_GAMES`, src/rules/minigames.ts: last episode's three
   * games, one string), `last_rhyme_rimes` (`LAST_RHYMES`, src/rules/rhyme.ts:
   * the rhyme room's families) and `charged_words` (`CHARGED`,
   * src/rules/charge.ts: the words Charge spelled lately).
   */
  recent: Record<string, string[]>;
  /**
   * When this blob was last written (ms, item 186): which of two copies is newer, the browser's or the save
   * file the dev server mirrors (src/state/mirror.ts). Absent in a blob from before item 186.
   */
  savedAt?: number;
  /**
   * Side trips (item 225): the record without them of each item one asked for. The draws go by it (`stat`), so a
   * trip changes none of her next episodes; the grown-ups page and the readout read the whole record above.
   */
  apart?: Partial<Record<ItemKind, Record<string, Stat>>>;
  /** Her episode while a side trip is on (item 225, src/episode/keep.ts), so that a reload does not lose it. */
  waiting?: unknown;
}

/**
 * Key words still to come this round. A word leaves the bag when she reads
 * it right first time; when no word the episode can use is left, the bag
 * refills and `round` counts up (`refill`, src/rules/bank.ts: every key word but most she reads well). A word she missed stays
 * in, or goes back in if a refill dropped it (`returnToBag`).
 */
export interface WordBag {
  left: string[];
  round: number;
}

/** Which bag: the sentence key words, the battle's right move words, or its wrong pads. */
export type BagKind = 'keys' | 'moves' | 'pads';

export type ItemKind = 'sounds' | 'words' | 'little' | 'spelling' | 'frames' | 'rimes' | 'onsets' | 'grabs';

function emptyStat(): Stat {
  return { seen: 0, right: 0, wrong: 0, recent: [], last: 0 };
}

function empty(): ProgressData {
  return { version: STORE_VERSION, sounds: {}, words: {}, little: {}, spelling: {}, frames: {}, rimes: {}, onsets: {}, grabs: {}, grabLevels: {}, bridgeLevels: {}, bag: { left: [], round: 0 }, moveBag: { left: [], round: 0 }, padBag: { left: [], round: 0 }, episodes: 0, recent: {} };
}

/** The help ramps that keep a level per word, each in its own `<kind>Levels` field. */
export type RampKind = 'grab' | 'bridge' | 'shifter' | 'rhyme';

function levelsField(kind: RampKind): `${RampKind}Levels` {
  return `${kind}Levels`;
}

/** How many past villains the store keeps. */
const VILLAINS_KEPT = 4;

/** Fields an older blob may still carry, moved into `recent` (item 076) or dropped (item 078) on load. */
interface LegacyData {
  /** Item 025's recent villains, newest last: now `recent.villain`. */
  villains?: string[];
  /** Item 027's last victory scene: now `recent.ending`. */
  ending?: string | null;
  /** Item 053's Charge the Spell help level per sound, unused since item 059. */
  chargeLevels?: Record<string, number>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The page's localStorage, or null where there is none or the browser blocks it (hunt 11: a blocked site's
 * `localStorage` getter throws a SecurityError, and the game never booted: a blank page).
 */
function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class ProgressStore {
  private data: ProgressData;
  private session: ProgressData = empty();
  /** Times lifetime was replaced whole (an erase, another tab's store, the save file): a `recentCopy` from before one is never put back. */
  private swaps = 0;
  /**
   * Minigame debug mode (item 086, src/episode/debug.ts): between `hold()` and
   * `release()` the store records as usual (the game under test reads it) but
   * saves nothing, and `release()` puts lifetime and session back as they were.
   */
  private held: { data: ProgressData; session: ProgressData } | null = null;
  /**
   * A side trip (item 225, src/episode/sideTrip.ts): a copy for its game to read, draw from and record in, dropped at its
   * end. Her answers go in `data` too (`record`), and nothing else does: no rotation, bag, due word or level.
   */
  private away: ProgressData | null = null;
  /** The grown-ups page is reading: her whole record, side trips and all (`outsideHold`). */
  private whole = false;
  /** Set once another tab wrote a blob this build cannot read (`reload`): this tab stops writing over it. */
  private readOnly = false;

  constructor(
    private readonly storage: StorageLike | null = defaultStorage(),
    private readonly now: () => number = Date.now,
  ) {
    this.data = this.read();
  }

  private read(): ProgressData {
    let raw: string | null | undefined;
    try {
      raw = this.storage?.getItem(STORE_KEY);
    } catch {
      // Blocked site storage (hunt 11): the game plays without saving.
      return empty();
    }
    if (!raw) return empty();
    const parsed = this.parse(raw);
    if (parsed) return parsed;
    try {
      this.storage?.setItem(`${STORE_KEY}.unreadable.${this.now()}`, raw);
    } catch {
      // Storage full or blocked: the old blob is not kept.
    }
    return empty();
  }

  /**
   * Another tab wrote the store (item 144, M72: the `storage` listener in src/state/progress.ts). Lifetime is
   * re-read, so this tab's next write builds on the other's episodes instead of writing back over them; the
   * session column (this page load's) stays. Everything the store hands out is a copy or read at once, so a
   * running scene keeps its plan and its later records land on the fresh data. A blob this build cannot read
   * (a newer version) is left alone: this tab keeps what it has and writes no more, so it never writes over a
   * newer build's store. An erased one (no blob, or fewer episodes than this tab had: only an erase lowers the
   * count) starts empty, today's column too, as `reset()` does. During a debug game (`hold`) it is what
   * `release()` comes back to, the game under test keeping its sandbox.
   */
  reload(): void {
    let raw: string | null | undefined;
    try {
      raw = this.storage?.getItem(STORE_KEY);
    } catch {
      return;
    }
    const fresh = raw ? this.parse(raw) : empty();
    if (!fresh) {
      this.readOnly = true;
      return;
    }
    this.readOnly = false;
    // Hunt 13: another tab's store replaces this one's, so a `recentCopy` taken before it is stale: Dad's 2
    // in the bedroom must not write it back over the other tab's episode or erase (`restoreRecent`).
    this.swaps++;
    const erased = !raw || fresh.episodes < (this.held?.data ?? this.data).episodes;
    if (this.held) {
      this.held.data = fresh;
      if (erased) this.held.session = empty();
    } else {
      this.data = fresh;
      if (erased) this.session = empty();
    }
  }

  /** A stored blob, brought up to date, or null when it is not this version's or not JSON. */
  private parse(raw: string): ProgressData | null {
    try {
      // Item 175: Ember Lark became Meryl. Her old id only ever meant her, wherever a blob holds it
      // (the `ally` and `villain` rotations, `quest_<helper>`, `scene_<helper>`, `story_fight_<person>`).
      const parsed = JSON.parse(raw.replaceAll('ember_lark', 'meryl')) as ProgressData & LegacyData;
      if (parsed.version !== STORE_VERSION) throw new Error(`version ${parsed.version}`);
      parsed.sounds ??= {};
      parsed.words ??= {};
      parsed.spelling ??= {};
      // Fields added without a version bump: an older blob simply has none yet.
      parsed.frames ??= {};
      parsed.little ??= {};
      // An empty bag with round 0 fills on the first draw.
      parsed.bag ??= { left: [], round: 0 };
      parsed.moveBag ??= { left: [], round: 0 };
      parsed.padBag ??= { left: [], round: 0 };
      parsed.episodes ??= 0;
      parsed.rimes ??= {};
      parsed.onsets ??= {};
      parsed.grabs ??= {};
      parsed.grabLevels ??= {};
      parsed.bridgeLevels ??= {};
      // Her last victory scene (the old `ending` field) seeds its rotation.
      parsed.recent ??= parsed.ending ? { ending: [parsed.ending] } : {};
      // The old villain list joins the rotations.
      if (parsed.villains?.length && !parsed.recent.villain) parsed.recent.villain = parsed.villains.slice(-VILLAINS_KEPT);
      delete parsed.villains;
      delete parsed.ending;
      // Charge the Spell's old help ramp is gone.
      delete parsed.chargeLevels;
      // A blob with no `bagKnown` knew the bag words before MUG RUG JUG.
      parsed.bagKnown ??= 'legacy';
      return parsed;
    } catch {
      return null;
    }
  }

  hold(): void {
    if (this.held) return;
    this.held = { data: this.snapshot(), session: this.sessionSnapshot() };
  }

  release(): void {
    if (!this.held) return;
    this.data = this.held.data;
    this.session = this.held.session;
    this.held = null;
  }

  /**
   * Read the store for the grown-ups page: as it was before `hold()` (opened during a debug game, it shows none of
   * it), and outside a side trip, with every answer she ever gave.
   */
  outsideHold<T>(f: () => T): T {
    const now = { data: this.data, session: this.session, away: this.away };
    this.data = this.held?.data ?? this.data;
    this.session = this.held?.session ?? this.session;
    this.away = null;
    this.whole = true;
    try {
      return f();
    } finally {
      this.data = now.data;
      this.session = now.session;
      this.away = now.away;
      this.whole = false;
    }
  }

  /** A side trip begins, or ends and leaves only her answers. */
  aside(on: boolean): void {
    this.away = on ? this.snapshot() : null;
  }

  /** What the game reads and draws from: a side trip's own copy, else her store. */
  private get here(): ProgressData {
    return this.away ?? this.data;
  }

  /** Her waiting episode, as `keepWaiting` was given it (src/episode/keep.ts looks it over), or null. */
  get waiting(): unknown {
    return structuredClone(this.data.waiting ?? null);
  }

  keepWaiting(episode: unknown): void {
    if (episode === null && this.data.waiting === undefined) return;
    if (episode === null) delete this.data.waiting;
    else this.data.waiting = structuredClone(episode);
    this.save();
  }

  private save(): void {
    if (this.held) return;
    this.write();
  }

  private write(): void {
    if (this.readOnly) return;
    this.data.savedAt = this.now();
    const raw = JSON.stringify(this.data);
    try {
      this.storage?.setItem(STORE_KEY, raw);
    } catch {
      // Storage full or blocked: progress is a nicety, never a crash.
    }
    try {
      this.onWrite?.(raw);
    } catch {
      // The mirror is a backup: it never stops the game.
    }
  }

  /** Told every blob the store writes (item 186: the dev server's save file, src/state/mirror.ts). Not during a debug game. */
  onWrite: ((raw: string) => void) | null = null;

  /**
   * Take `raw` as the whole store (item 186: the save file, newer than this browser's copy, at boot). Saved
   * here at once; today's column starts empty. False, and nothing changed, when this build cannot read it.
   */
  replace(raw: string): boolean {
    const fresh = this.parse(raw);
    if (!fresh) return false;
    this.swaps++;
    // During a debug game (a stale tab switching to the file, item 194) it is what `release()` comes back to,
    // the game under test keeping its sandbox, as `reload` does.
    if (this.held) this.held = { data: fresh, session: empty() };
    else {
      this.data = fresh;
      this.session = empty();
    }
    this.readOnly = false;
    try {
      this.storage?.setItem(STORE_KEY, JSON.stringify(this.held?.data ?? this.data));
    } catch {
      // Blocked storage: the game still plays from the replaced data.
    }
    return true;
  }

  /**
   * Record one answered item. `firstTry` is whether the very first answer was
   * right; `wrongTries` is how many wrong answers came before the right one.
   * `game`: which game asked (item 224), once a try: a second record of the same
   * answer (its frame, its rime) gives none.
   */
  record(kind: ItemKind, id: string, firstTry: boolean, wrongTries: number, game?: GameTag): void {
    const count = (s: Stat) => {
      s.seen++;
      s.right++;
      s.wrong += wrongTries;
      s.recent = [...s.recent, firstTry].slice(-RECENT);
      s.last = this.now();
    };
    if (this.away) {
      // On a side trip: what the draws know of this item stays as it is now.
      const apart = ((this.data.apart ??= {})[kind] ??= {});
      apart[id] ??= structuredClone(this.data[kind][id] ?? emptyStat());
      const its = this.away.apart?.[kind]?.[id];
      count((this.away[kind][id] ??= emptyStat()));
      if (its) count(its);
    } else {
      const apart = this.data.apart?.[kind]?.[id];
      if (apart) count(apart);
    }
    for (const d of [this.data, this.session]) count((d[kind][id] ??= emptyStat()));
    const d = this.here;
    // Item 067: a word read right first time joins her latest reads, which the draws lean away
    // from; a missed one leaves them, so it keeps its full weight.
    if (kind === 'words') {
      const was = (d.recent.words ?? []).filter((w) => w !== id);
      d.recent.words = firstTry ? [...was, id].slice(-VARIETY.words) : was;
      // M93: a miss is due back; read again, right, in a later episode (not thrown minutes after), it is not.
      const back = d.episodes + NEW_FIRST.due;
      if (!firstTry) (d.due ??= {})[id] = back;
      else if (d.due && d.due[id]! < back) delete d.due[id];
    }
    if (kind === 'little') {
      if (!firstTry) (d.littleDue ??= {})[id] = d.episodes + LITTLE.due;
      else if (d.littleDue) delete d.littleDue[id];
    }
    if (game) logTry((this.data.tries ??= {}), day(this.now()), game, id, firstTry, this.away !== null);
    this.save();
  }

  /** The little words' due counts (`littleDue`), and the count of episodes now. */
  littleDues(): { due: Record<string, number>; now: number } {
    return { due: { ...this.here.littleDue }, now: this.here.episodes };
  }

  /** The words she missed and has not read right since, each with the `episodes` count it is due back by, and that count now (M93). */
  dues(): { due: Record<string, number>; now: number } {
    return { due: { ...this.here.due }, now: this.here.episodes };
  }

  /** She said an item along with the helper (item 106): counted as modelled, never as a read. */
  model(kind: ItemKind, id: string): void {
    for (const d of [this.data, this.session]) {
      const s = (d[kind][id] ??= emptyStat());
      s.modelled = (s.modelled ?? 0) + 1;
    }
    this.save();
  }

  /** A rotation's recent picks, newest last (item 067; `recent` in ProgressData). */
  recentOf(kind: string): string[] {
    return [...(this.here.recent[kind] ?? [])];
  }

  /** Every rotation as it stands, for `restoreRecent`. */
  recentCopy(): { recent: Record<string, string[]>; swaps: number } {
    return { recent: structuredClone(this.here.recent), swaps: this.swaps };
  }

  /** Put every rotation back as `recentCopy` found it (item 174: an episode dropped in the bedroom), unless the store was replaced since. */
  restoreRecent(copy: { recent: Record<string, string[]>; swaps: number }): void {
    if (copy.swaps !== this.swaps) return;
    this.here.recent = structuredClone(copy.recent);
    this.save();
  }

  /** An episode used `id` for rotation `kind`: kept (the latest `keep`) so the next episodes differ. */
  remember(kind: string, id: string, keep: number = VARIETY.rotations): void {
    const was = (this.here.recent[kind] ?? []).filter((x) => x !== id);
    this.here.recent[kind] = [...was, id].slice(-Math.max(1, keep));
    this.save();
  }

  episodeDone(): void {
    this.data.episodes++;
    this.session.episodes++;
    this.save();
  }

  /** An episode was cast with this villain (a person): the last VILLAINS_KEPT are kept (`recent.villain`) so the next ones differ. */
  villainMet(person: string): void {
    this.remember('villain', person, VILLAINS_KEPT);
  }

  /**
   * A word's level on a help ramp (the warm-up's, the Stretchy Bridge's, the
   * Shape-Shifter's, the rhyme room's), or `fallback` (the ramp's startLevel)
   * if she has never met it there.
   */
  rampLevel(kind: RampKind, word: string, fallback: number): number {
    return this.here[levelsField(kind)]?.[word] ?? fallback;
  }

  setRampLevel(kind: RampKind, word: string, level: number): void {
    (this.here[levelsField(kind)] ??= {})[word] = level;
    this.save();
  }

  private bagField(which: BagKind): 'bag' | 'moveBag' | 'padBag' {
    return which === 'keys' ? 'bag' : which === 'moves' ? 'moveBag' : 'padBag';
  }

  /** A word bag, as stored (a copy). */
  bag(which: BagKind = 'keys'): WordBag {
    const b = this.here[this.bagField(which)];
    return { left: [...b.left], round: b.round };
  }

  /** She read a word right first time: it leaves the bag until the next round. */
  takeFromBag(word: string, which: BagKind = 'keys'): void {
    const b = this.here[this.bagField(which)];
    b.left = b.left.filter((w) => w !== word);
    this.save();
  }

  /** A new round: the bag holds `words` again. */
  refillBag(words: string[], which: BagKind = 'keys'): void {
    const f = this.bagField(which);
    this.here[f] = { left: [...new Set(words)], round: this.here[f].round + 1 };
    this.save();
  }

  /**
   * Words new to the game (item 035's MUG RUG JUG) join her key-word round
   * already under way, so she meets them this round, not after the bag
   * empties. `catalogue` is every bag word the game has now; `bagKnown`
   * remembers the catalogue last seen, and a blob saved before item 035
   * (`'legacy'`) knew `legacy`. A word in neither goes into the bag (item
   * 037's words, from a blob that remembers 035's catalogue). A word the game
   * no longer has leaves the bag, so a bag of only such words counts as
   * empty and refills.
   */
  topUpBag(catalogue: string[], legacy: string[]): void {
    const was = this.here.bagKnown;
    const known = was === 'legacy' ? legacy : (was ?? catalogue);
    const b = this.here.bag;
    const add = b.round ? catalogue.filter((w) => !known.includes(w) && !b.left.includes(w)) : [];
    const gone = b.left.filter((w) => !catalogue.includes(w));
    b.left = [...b.left.filter((w) => catalogue.includes(w)), ...add];
    const changed = add.length > 0 || gone.length > 0 || !was || was === 'legacy' || catalogue.some((w) => !was.includes(w));
    this.here.bagKnown = [...catalogue];
    if (changed) this.save();
  }

  /** A word she missed goes back in, so it can come round again before the bag empties. */
  returnToBag(word: string, which: BagKind = 'keys'): void {
    const b = this.here[this.bagField(which)];
    if (!b.left.includes(word)) b.left.push(word);
    this.save();
  }

  /** One item's record: as the draws go by it, side trips left out (`apart`), but on the grown-ups page (`whole`) and in the session column. */
  stat(kind: ItemKind, id: string, horizon: 'lifetime' | 'session' = 'lifetime'): Stat {
    if (horizon === 'session') return this.session[kind][id] ?? emptyStat();
    const d = this.here;
    return (this.whole ? undefined : d.apart?.[kind]?.[id]) ?? d[kind][id] ?? emptyStat();
  }

  /**
   * How shaky an item is, 0 (solid) .. 1 (unknown or often missed). Unseen
   * items count as fairly shaky so new things get introduced (`SHAKINESS` in config).
   */
  shakiness(kind: ItemKind, id: string): number {
    const s = this.stat(kind, id);
    if (s.recent.length === 0) return SHAKINESS.unseen;
    const misses = s.recent.filter((r) => !r).length / s.recent.length;
    // Fewer than `solidAfter` (three) tries is not enough to call it solid.
    const confidence = Math.min(1, s.recent.length / SHAKINESS.solidAfter);
    return Math.max(SHAKINESS.floor, misses * confidence + 0.5 * (1 - confidence));
  }

  snapshot(): ProgressData {
    return JSON.parse(JSON.stringify(this.data)) as ProgressData;
  }

  sessionSnapshot(): ProgressData {
    return JSON.parse(JSON.stringify(this.session)) as ProgressData;
  }

  /** Erase all progress: the grown-ups page's F8-twice (ParentScene) and the tests. */
  reset(): void {
    this.swaps++;
    this.data = empty();
    // Today's column too: an erase that left it showed counts for words with none (item 039).
    this.session = empty();
    // Erased during a debug game (item 086): erased for good, not put back on release.
    if (this.held) this.held = { data: empty(), session: empty() };
    if (this.away) this.away = empty();
    // An erase is meant: it writes even over a blob another tab's newer build left (item 144).
    this.readOnly = false;
    this.write();
  }
}
