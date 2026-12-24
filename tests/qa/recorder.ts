/**
 * The bug-hunt checker's recorder: it polls the game beside the driver, shoots at meaningful moments and runs the
 * checks (`checks.ts`, `wording.ts`) at each. Every `*.pw.ts` here imports this file, which also sets real voice and
 * real walking for the run and says where its output goes.
 */

import { mkdirSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { FREE_PLAY, GAME_WIDTH, REACH } from '../../src/config';
import { scratchPath } from '../../tools/scratch';
import { SPEED, VOICE, driver, state, type WWState } from '../harness';
import { SHOT_QUALITY } from '../sheets';
import { fighterIssues, layoutIssues, leakIssues, logIssues, padReachIssues, placeholderArt, soundGapIssues, spawnIssues, voiceBuildIssues, type Issue, type Since } from './checks';
import { qaLayout, qaSince } from './probe';
import { clippedIssues, giveawayIssues, letterNameIssues, pacingIssues, powerRepeatIssues, spellingIssues } from './wording';

// Item 083: real voice and real walking: the checker looks and listens as she would.
VOICE.mode = 'real';
driver.walk = true;

const TAG = process.env.QA_TAG ?? 'now';
export const OUT = scratchPath('qa', TAG);
const PLACEHOLDERS = placeholderArt();
// Lines with no clip, or a clip for old text: the same for every scenario, so read once (item 062).
export const VOICE_BUILD = voiceBuildIssues();

/**
 * One at a time per page (hunt 12, W61): a viewport change landing while a screenshot was in flight left the page
 * at the old size's metrics while Playwright shot at the new one, and a whole move choice came out at the last
 * window's fit. Screenshots and resizes queue here; a resize gives the game a beat to refit before the next shot.
 */
const pageQueues = new WeakMap<Page, Promise<unknown>>();
export function serial<T>(page: Page, fn: () => Promise<T>): Promise<T> {
  const next = (pageQueues.get(page) ?? Promise.resolve()).then(fn, fn);
  pageQueues.set(page, next.catch(() => undefined));
  return next;
}

/** The recorder: polls state beside the driver, shoots at meaningful moments, runs the checks. */
export class Recorder {
  issues = new Map<string, Issue & { count: number }>();
  shots = 0;
  private running = true;
  private loop: Promise<void>;
  private sig = { scene: '', voice: '', round: '', phase: '', choice: '', said: 0, recap: 0, ult: 0 };
  private roundStart = 0;
  /** The move choices already checked for a pad in her reach (`padReachIssues`). */
  private padsSeen = new Set<string>();
  private fightersSeen = new Set<string>();
  /** The room's spots at the last poll (`spawnIssues`). */
  private spotIds = new Set<string>();
  private spotRound = '';
  private qaT = 0;
  last: WWState | null = null;
  lastShot = '';
  /** Hunt 14: in a battle, a shot at least this often (real ms; 0: only at the usual moments). */
  beatMs = 0;
  private shotAt = 0;
  /** The episode's victory scene (`episode` sets it) and fight style, kept as they pass (the variety check, item 069). */
  endingId = '';
  fight = '';
  /** Hunt 15: each choice of a battle as it opened first and closed (the probe's clock), for the gaps between them. */
  choices: { part: number; kind: string; right: string; from: number; to: number }[] = [];
  private choosing = '';
  /** Free play's shots in the scene with the most (a mash scenario reports that its presses landed). */
  shotsFired = 0;
  /** Each scene's visits, real ms (item 059's pacing check); `wrong` when the scenario answers wrong on purpose. */
  private visit = { scene: '', at: 0 };
  visits: { scene: string; ms: number; wrong: boolean }[] = [];
  wrong = false;
  /** No voice manifest on purpose (`voiceless`, M19): every line is a caption with no clip, so `voice-silent ... (none)` is the point, not an issue. */
  voiceless = false;
  constructor(
    private readonly page: Page,
    private readonly dir: string,
    private readonly max = 400,
  ) {
    mkdirSync(dir, { recursive: true });
    this.loop = this.run();
  }

  add(list: Issue[], shot?: string): void {
    for (const i of list) {
      if (this.voiceless && i.kind === 'voice-silent' && /\(none\)/.test(i.detail)) continue;
      const have = this.issues.get(i.key);
      if (have) have.count++;
      else this.issues.set(i.key, { ...i, ...(shot ? { shot } : {}), count: 1 });
    }
  }

  private async run(): Promise<void> {
    while (this.running) {
      try {
        await this.tick();
      } catch {
        // The page is navigating or gone: try again.
      }
      await this.page.waitForTimeout(90);
    }
  }

  private async tick(): Promise<void> {
    const s = await state(this.page);
    this.last = s;
    if (s.battle?.fight) this.fight = s.battle.fight;
    // Free play (item 060): never more live shots than the cap.
    const play = s.play;
    if (play) {
      this.shotsFired = Math.max(this.shotsFired, play.shots);
      if (play.maxLive > FREE_PLAY.maxShots) this.add([{ kind: 'shots-over-cap', severity: 'bug', scene: s.scene, detail: `${play.maxLive} live shots (cap ${FREE_PLAY.maxShots})`, key: `shotcap:${s.scene}` }], this.lastShot);
    }
    const q = await qaSince(this.page, this.qaT);
    this.qaT = q.now;
    this.watchChoice(s, q.now);
    // Every spot seen this round: one coming back (the word machine's wrong tile, back in the slot she
    // took it from, under her) is not new (hunt 10, `story_mash_wrong`).
    const round = `${s.scene}:${s.room?.round ?? ''}`;
    if (round !== this.spotRound) this.spotIds = new Set();
    this.spotRound = round;
    this.add(spawnIssues(this.spotIds, s, REACH), this.lastShot);
    this.add(padReachIssues(this.padsSeen, s, REACH), this.lastShot);
    // Hunt 12: a fighter off the screen, or come over a pad in a choice: shot as it is seen.
    const fighters = fighterIssues(this.fightersSeen, s, GAME_WIDTH);
    if (fighters.length) {
      await this.capture(`fighter_${fighters[0]!.kind}`);
      this.add(fighters, this.lastShot);
    }
    for (const sp of s.room?.spots ?? []) this.spotIds.add(sp.id);
    this.add(logIssues({ ...q, console: [], missingArt: [], flashes: [] }, SPEED));
    this.add(clippedIssues(q.voice));
    this.add(letterNameIssues(q.voice));
    if (s.scene !== this.visit.scene) {
      if (this.visit.scene) this.visits.push({ scene: this.visit.scene, ms: (Date.now() - this.visit.at) * SPEED, wrong: this.wrong });
      this.visit = { scene: s.scene, at: Date.now() };
    }
    const sig = {
      scene: s.scene,
      voice: s.voice.speaking && !s.voice.speaking.startsWith('letter_') ? s.voice.speaking : this.sig.voice,
      round: s.room?.round ?? '',
      phase: s.battle ? `${s.battle.phase}` : '',
      choice: s.battle?.choice ? `${s.battle.choice.right}:${s.battle.choice.open}:${s.battle.choice.misses}` : '',
      said: s.ending?.said.length ?? 0,
      recap: s.recap.length,
      ult: (s.battle?.ultimates ?? 0) + (s.battle?.combos ?? 0) * 100,
    };
    const why = (Object.keys(sig) as (keyof typeof sig)[]).find((k) => sig[k] !== this.sig[k] && sig[k] !== '');
    if (sig.round !== this.sig.round) this.roundStart = q.now;
    this.sig = sig;
    if (!why) {
      if (this.beatMs && s.battle && !s.battle.choice && Date.now() - this.shotAt > this.beatMs) await this.capture(`beat_${s.battle.phase}`);
      return;
    }
    // A line: shoot a moment in, so the box and the karaoke are up.
    if (why === 'voice') await this.page.waitForTimeout(Math.max(120, 600 / SPEED));
    await this.capture(why === 'voice' ? `v_${sig.voice}` : `${why}_${String(sig[why]).replace(/[^\w-]+/g, '-').slice(0, 40)}`);
  }

  /** The battle's choices (`choices`), and a power name said over open pads (item 206: never over a reading moment). */
  private watchChoice(s: WWState, now: number): void {
    const c = s.battle?.choice;
    const id = c ? `${c.kind}:${c.right}` : '';
    if (id !== this.choosing) {
      if (this.choosing) this.choices.at(-1)!.to = Math.round(now);
      if (c) this.choices.push({ part: s.battle!.part, kind: c.kind, right: c.right, from: Math.round(now), to: 0 });
      this.choosing = id;
    }
    const said = s.voice.speaking ?? '';
    if ((c?.open || s.battle?.herWord) && /^(move|super|combo)_/.test(said)) this.add([{ kind: 'power-over-reading', severity: 'bug', scene: s.scene, detail: `${said} while ${c ? `the pads ask for ${c.right}` : `${s.battle!.herWord} waits for her green`}`, key: `power-over:${said}` }], this.lastShot);
  }

  async capture(label: string): Promise<void> {
    const s = await state(this.page);
    const l = await qaLayout(this.page);
    const q = await qaSince(this.page, 0);
    let shot: string | undefined;
    this.shotAt = Date.now();
    if (this.shots < this.max) {
      this.shots++;
      // JPEG at 75 (item 185): ~150 KB a shot against PNG's ~1 MB, captions and pad words as legible.
      shot = `${this.dir}/${String(this.shots).padStart(3, '0')}_${s.scene}_${label}.jpg`;
      // Bounded (hunt 9): the config sets no action timeout, so a screenshot that never got its frame waited forever.
      await serial(this.page, () => this.page.screenshot({ path: shot, type: 'jpeg', quality: SHOT_QUALITY, timeout: 20_000 })).catch(() => undefined);
      this.lastShot = shot;
    }
    // A picked picture pops up as its word is said (hunt 7, W33): the answer is made, so its brush
    // with the banner or a box is not a covered target.
    // The shot's own label too (hunt 8): a moment in, the bus can be between the line's queue and its start.
    const said = s.voice.speaking?.startsWith('word_') ? s.voice.speaking.slice(5) : label.startsWith('v_word_') ? label.slice(7) : null;
    // The hub's circle under the story's own lines (hunt 8, W35: item 121's three-row lines) is W12's
    // ruling; the line sending her there keeps off it (`cover.spec`), so that one stays a bug.
    const story = s.scene === 'Hub' && /^hub_\w+_line\d$/.test(s.voice.speaking ?? '');
    // The entry hall once her pick is made (W33: "You got it! Now let's go out the door!" over the bottom row):
    // ruled, not a bug (hunt 9: every sweep flagged it again).
    const hallDone = s.scene === 'Entry' && (s.room?.round === 'entry:door' || /_grab_door$/.test(s.voice.speaking ?? '') || /grab_door$|entry-door$/.test(label));
    // The Shape-Shifter's next stones popping in under the praise box (W30): ruled too (hunt 9: flagged in every sweep).
    const praise = /_(right_\d+|shifter_fixed(_\d+)?)$/;
    const shifterPraise = s.scene === 'ShifterRoom' && (praise.test(s.voice.speaking ?? '') || praise.test(label));
    const layout = layoutIssues(l, s.scene, PLACEHOLDERS)
      .filter((i) => !(said && i.kind === 'target-covered' && i.detail.startsWith(`${said} `)))
      .map((i) => (story && i.kind === 'target-covered' && i.detail.startsWith('circle ') ? { ...i, kind: 'target-covered-ruled', severity: 'look' as const } : i))
      .map((i) => (hallDone && i.kind === 'target-covered' && i.detail.startsWith('grab_') ? { ...i, kind: 'target-covered-ruled', severity: 'look' as const } : i))
      .map((i) => (shifterPraise && i.kind === 'target-covered' && i.detail.startsWith('stone_') ? { ...i, kind: 'target-covered-ruled', severity: 'look' as const } : i))
      // W57 (hunt 12): the creature's word said as the next link's pictures pop in under its box, about a second.
      .map((i) => (s.scene === 'ShifterRoom' && i.kind === 'target-covered' && (said !== null) ? { ...i, kind: 'target-covered-ruled', severity: 'look' as const } : i));
    this.add(layout, shot);
    this.add(leakIssues(s, l, q.voice.filter((v) => v.t >= this.roundStart)), shot);
    this.add(spellingIssues(l, q.voice, s.scene), shot);
    // Words she has read, the warm-up's (said once she has grabbed it), and the gift word (item 092: told
    // and shown in the hub's story, its effect beside its card: FIN's fins): their pictures may wear them.
    // The Shape-Shifter's first creature (item 096) is said and labelled: shown, not read (hunt 6). The rhyme
    // room's two rhyming words (item 139) too: said, each on its card (`onCards`: the last round's stay up
    // under its praise while the hooks already name the next round's, hunt 11).
    // In a battle her fetched things too: read in the house, or put there by a `fetched=` boot (hunt 7: "THE BUN!").
    const done = [...s.episode.read, ...(s.scene === 'Battle' ? (s.episode.fetched ?? []) : []), ...(s.episode.grab && (s.scene !== 'Entry' || !['intro', 'find'].includes(s.room?.grab?.phase ?? 'intro')) ? s.episode.grab.words : []), ...(s.episode.gift ? [s.episode.gift] : []), ...(s.room?.shifter ? [s.room.shifter.start] : []), ...(s.room?.rhyme?.shown ?? []), ...(s.room?.rhyme?.onCards ?? [])];
    // Not in `qa fight`'s battles booted alone (`beatMs`): nothing was read in a house there.
    if (!this.beatMs) this.add(giveawayIssues(l, s.scene, done), shot);
  }

  /** After a reload (item 080): the probe's clock starts again from nothing. */
  reloaded(): void {
    this.qaT = 0;
    this.roundStart = 0;
  }

  /**
   * A run that threw: its last shot and a `stall` issue, in `scene` (unset: the last one seen). Returns the error's
   * first line. The shot is bounded (hunt 9: a reload at hub part 2 never came back, and the stall's own
   * `page.evaluate` then waited on the wedged page for the rest of the 30-minute timeout, so the
   * scenario never wrote its JSON). Past 20 s the stall is reported without its shot.
   */
  async stall(err: unknown, key: string, scene?: string): Promise<string> {
    let detail = String(err).split('\n')[0]!;
    const shot = await Promise.race([this.capture('stall').then(() => true, () => true), new Promise<boolean>((done) => setTimeout(() => done(false), 20_000))]);
    if (!shot) detail += ' (the page stopped answering)';
    this.add([{ kind: 'stall', severity: 'bug', scene: scene ?? this.last?.scene ?? '', detail, key: `stall:${key}` }], this.lastShot);
    return detail;
  }

  /** The page's errors (`collectErrors`), an issue each; `where` goes before each one's text. */
  errors(list: string[], scene: string, where = ''): void {
    for (const e of list) this.add([{ kind: 'page-error', severity: 'bug', scene, detail: `${where}${e}`, key: `pageerror:${e.slice(0, 80)}` }]);
  }

  /** The checks that need a run's whole log (`q`) at once: what they look for can straddle two polls. */
  wholeLog(q: Since): void {
    // A burst of flashes.
    this.add(logIssues({ ...q, voice: [], locks: [], spikes: [] }, SPEED));
    // Hunt 12: a sound-out's letter sounds never run together.
    this.add(soundGapIssues(q.voice, q.locks));
    this.add(powerRepeatIssues(q.voice));
  }

  async stop(): Promise<void> {
    this.running = false;
    await this.loop;
    this.add(pacingIssues(this.visits));
  }
}

/** Everything in the store, raw (item 080's reload probe compares it across a reload). */
export const store = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));

/** `p`, or `fallback` after `ms`: what the scenario still reads from a page that may be wedged (hunt 9). */
export const bounded = <T,>(p: Promise<T>, ms: number, fallback: T): Promise<T> => Promise.race([p.catch(() => fallback), new Promise<T>((done) => setTimeout(() => done(fallback), ms))]);

/** The probe's log when the page no longer answers. */
export const NO_SINCE: Since = { voice: [], locks: [], spikes: [], flashes: [], console: [], missingArt: [], frames: {}, now: 0 };
