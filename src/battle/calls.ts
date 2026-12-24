/**
 * Power names said aloud in a battle (item 206; the pacing is CALLS in src/config.ts).
 *
 * Every name goes through here, so one place keeps the rules: her reading comes first. No call
 * starts while a word choice is up (from the moment it begins until her move has fired) or Charge's
 * words are read and spelled (hunt 15), nor
 * while any line is being said or has only just ended, and none cuts another line off.
 *
 * - `move`: a big move (power 2 or more) says its name, again only after CALLS.repeat, in the
 *   next gap within CALLS.moveWait; with none it goes unsaid. The sides take turns: the one that
 *   spoke last needs a longer gap (CALLS.turn). A villain's comes with a roar, cackle or growl
 *   (content/battle/cries.ts), or is only that when the name was said lately. A small move now
 *   and then has a grunt.
 * - `soon`: a combo's, a finisher's or a counter's name: it waits for its gap, ahead of any move's,
 *   CALLS.superWait at most for each name in the queue up to it.
 *
 * The super her own word fires, and the villain's ultimate, are said by the director itself.
 */

import type { AbilitySpec } from '../../content/battle/types';
import { cryOf } from '../../content/battle/cries';
import { moveLine } from '../../content/voice/ids';
import { sfxCry, sfxGrunt } from '../audio/sfx';
import { CALLS } from '../config';
import { voiceBank } from '../voice/VoiceBank';
import { voiceBus } from '../voice/VoiceBus';
import type { Fighter, Team } from './Fighter';

export interface CallHost {
  readonly stats: { cries: number };
}

/** A name to say by `f`, from `from` (after its cry) until `until`. */
interface Waiting {
  id: string;
  f: Fighter;
  from: number;
  until: number;
  cried?: boolean;
}

/** A big move: one with a voiced name (tools/voice/compose.ts). */
const BIG = 2;

export class BattleCalls {
  /** A word choice is up, or about to be: nothing is called. */
  private held = false;
  private holds = 0;
  private waiting: Waiting[] = [];
  /** Each side's latest big move with its name still to say. */
  private readonly next: Partial<Record<Team, Waiting>> = {};
  private lastTeam: Team = 'hero';
  /** Who said each side's last name: a teammate's waiting name is not displaced by theirs. */
  private readonly lastBy: Partial<Record<Team, Fighter>> = {};
  /** No move's name starts before this (the villain's ultimate is about to be named). */
  private hushUntil = -Infinity;
  private readonly saidAt = new Map<string, number>();
  private readonly criedAt: Record<Team, number> = { hero: -Infinity, villain: -Infinity };
  private readonly gruntedAt: Record<Team, number> = { hero: -Infinity, villain: -Infinity };

  constructor(private readonly b: CallHost) {}

  private get open(): boolean {
    return !this.held && voiceBus.quietFor(CALLS.breath);
  }

  private say(id: string, f: Fighter): void {
    this.saidAt.set(id, performance.now());
    this.lastTeam = f.team;
    this.lastBy[f.team] = f;
    void voiceBus.say(id, 'bark', f);
  }

  /** The director says her super's name itself: not said again until CALLS.repeat has passed. */
  said(id: string): void {
    this.lastTeam = 'hero';
    this.saidAt.set(id, performance.now());
  }

  /** `f` has cast `ab` by itself in the fight. */
  move(f: Fighter, ab: AbilitySpec): void {
    if (!f.isMain || this.held) return;
    if (ab.power < BIG) {
      if (this.open && Math.random() < CALLS.grunt) this.cry(f, this.gruntedAt, () => sfxGrunt(f.init.size < 1.1 ? 1.5 : 1));
      return;
    }
    const id = moveLine(f.init.id, ab.id);
    const due = voiceBank.has(id) && performance.now() - (this.saidAt.get(id) ?? -Infinity) > CALLS.repeat;
    const now = performance.now();
    const kept = this.next[f.team];
    if (kept && now < kept.until && kept.f !== f && this.lastBy[f.team] === f) return;
    if (due) this.next[f.team] = { id, f, from: now, until: now + CALLS.moveWait };
    else if (f.team === 'villain' && this.open) this.villainCry(f);
  }

  /** No taunt now: a name is waiting for its gap, or she is reading. */
  get wanted(): boolean {
    return this.held || this.waiting.length > 0 || Boolean(this.next.hero ?? this.next.villain);
  }

  /** A combo's, a finisher's or a counter's name (`soon`) is still waiting to be said. */
  get pending(): boolean {
    return this.waiting.length > 0;
  }

  /** No move's name begins for `ms`: the villain's ultimate is about to have its own. */
  hush(ms: number): void {
    this.hushUntil = performance.now() + ms;
  }

  /** A name that waits for its gap: said when one comes, or let go. */
  soon(id: string, f: Fighter): void {
    const now = performance.now();
    if (voiceBank.has(id)) this.waiting.push({ id, f, from: now, until: now + CALLS.superWait * (this.waiting.length + 1) });
  }

  /** The villain's roar, cackle or growl; false when it had one just now. Its ultimate (`always`) has one whatever came before. */
  villainCry(f: Fighter, always = false): boolean {
    const { kind, pitch } = cryOf(f.init.id.replace(/_evil$/, ''));
    if (always) this.criedAt[f.team] = -Infinity;
    return this.cry(f, this.criedAt, () => sfxCry(kind, pitch));
  }

  private cry(f: Fighter, last: Record<Team, number>, play: () => void): boolean {
    const now = performance.now();
    if (this.held || now - last[f.team] < CALLS.cryGap) return false;
    last[f.team] = now;
    this.b.stats.cries++;
    play();
    return true;
  }

  /** Every frame. */
  update(): void {
    if (!this.open) return;
    const now = performance.now();
    this.waiting = this.waiting.filter((w) => w.until > now && w.f.active);
    const sup = this.waiting.shift();
    if (sup) return this.say(sup.id, sup.f);
    if (now < this.hushUntil) return;
    const other: Team = this.lastTeam === 'hero' ? 'villain' : 'hero';
    for (const team of [other, this.lastTeam]) {
      const w = this.next[team];
      if (!w || now < w.from) continue;
      if (team === this.lastTeam && now < w.until && !voiceBus.quietFor(CALLS.turn)) continue;
      const fits = now < w.until && w.f.active && !w.f.floored;
      // A villain's cry first, then its name.
      if (fits && team === 'villain' && !w.cried && this.villainCry(w.f)) {
        Object.assign(w, { cried: true, from: now + CALLS.cryLead, until: w.until + CALLS.cryLead });
        return;
      }
      delete this.next[team];
      if (fits) return this.say(w.id, w.f);
    }
  }

  /**
   * A word choice begins, or the villain is beaten: no more calls, the waiting ones are let go.
   * Returns what lets them start again (nothing, once a later hold has begun).
   */
  hold(): () => void {
    const n = ++this.holds;
    this.held = true;
    this.waiting = [];
    delete this.next.hero;
    delete this.next.villain;
    return () => {
      if (n === this.holds) this.held = false;
    };
  }
}
