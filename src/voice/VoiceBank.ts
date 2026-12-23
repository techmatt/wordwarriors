/**
 * The game's entire knowledge of voice: `public/voice-gen/manifest.json`.
 *
 * Ported from Seraphina's VoiceBank, with manifest groups added: there are
 * well over a thousand lines (every narrator line exists once per possible
 * ally), so nothing decodes up front. `loadGroups([...])` fetches and decodes
 * exactly the groups a scene is about to use, and is safe to call repeatedly.
 * Voice loading must never be what stops a four-year-old playing: no manifest
 * means a mute game with the captions still showing (from lines.json, M19).
 */

import { getAudioContext, unlockAudio } from '../audio/context';
import { holdPlan, holdSamples, type HoldMode } from '../audio/holdSound';
import { realTimeout } from '../realTime';
import { MANIFEST_VERSION, type ManifestLine, type VoiceManifest } from './manifest';

/** A built line, as the manifest gives it (`src/voice/manifest.ts`, the schema `voice:build` writes too). */
export type VoiceLine = ManifestLine;

/**
 * Clips fetched and decoded at once: what one group used to run (item 062).
 * Six (HTTP/1.1's connections a host) left the connections idle while clips
 * decoded, and boot, which then waited for core's ~290 clips, took twice as long.
 */
const DECODE_SLOTS = 12;
/**
 * Of those, the most a group's background clips take (item 150). Twelve
 * background fetches, at Chromium's default `high` priority for a fetch, held
 * all six of a host's connections: on a slow server (Matt's day-old dev
 * server) a scene's art queued behind them (the Wait screen) and so did the
 * line being said (late). Background clips now ask at `low` and leave two
 * connections free; a line about to be said asks at `high` and may take any
 * of the twelve.
 */
const BACKGROUND_SLOTS = 4;
/** A clip's fetch is given up after this (item 057 saw one hang 60 s), freeing its slot. Wall-clock time (`realTimeout`). */
const FETCH_TIMEOUT_MS = 15_000;
/** A caption-only line's pace, a word every this many seconds (VoiceBus's estimate for a line with no clip uses it too). */
export const WORD_S = 0.35;

interface DecodeJob {
  id: string;
  group: string;
  /** Asked for by `ensure` (a line about to be said), not only by its group. */
  urgent: boolean;
  done: Promise<void>;
  run(): Promise<void>;
  /** Taken off the queue before it ran: its awaiters resolve, nothing decoded. */
  cancel(): void;
}

export class VoiceBank {
  private readonly lines = new Map<string, VoiceLine>();
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly groups = new Map<string, Promise<void>>();
  private manifest: Promise<boolean> | null = null;
  /** Decodes queued or under way, by line id; `waiting` is the queue, front first. */
  private readonly jobs = new Map<string, DecodeJob>();
  private readonly waiting: DecodeJob[] = [];
  private readonly failed = new Set<string>();
  private active = 0;

  /** Read the manifest only; cheap. */
  load(base = import.meta.env.BASE_URL): Promise<boolean> {
    this.manifest ??= (async () => {
      try {
        const response = await fetch(`${base}voice-gen/manifest.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const manifest = (await response.json()) as VoiceManifest;
        // Played all the same: voice loading never stops the game.
        if (manifest.version !== MANIFEST_VERSION) console.warn(`voice: the manifest is version ${manifest.version}, the game reads ${MANIFEST_VERSION}: run npm run voice:build`);
        for (const line of manifest.lines) this.lines.set(line.id, line);
        return true;
      } catch (error) {
        console.warn('voice: no manifest, running mute with captions from lines.json', error);
        await this.captionsOnly();
        return false;
      }
    })();
    return this.manifest;
  }

  /**
   * M19 (item 082): with no manifest (a fresh checkout before `voice:build`, a
   * broken junction) the line texts come from `content/voice/lines.json`, its own
   * chunk fetched only here, so every instruction still shows its caption, each
   * word timed at WORD_S. No audio: nothing is fetched or decoded for them.
   */
  private async captionsOnly(): Promise<void> {
    try {
      const { default: lines } = (await import('../../content/voice/lines.json')) as { default: { id: string; speaker: string; group: string; text: string }[] };
      for (const l of lines) {
        const words = l.text.split(/\s+/).filter(Boolean).map((word, i) => ({ word, start: i * WORD_S, end: (i + 1) * WORD_S - 0.05 }));
        this.lines.set(l.id, { id: l.id, speaker: l.speaker, group: l.group, text: l.text, audio: '', words, duration: words.length * WORD_S });
      }
    } catch (error) {
      console.warn('voice: no lines.json either, running without captions', error);
    }
  }

  /**
   * Test-only, set with `voiceBus.instant` (item 202): instant voice plays no clip, so the groups
   * (~500 clips, 110-170 MB decoded an episode) are not fetched. A line asked for by `ensure` still is.
   */
  skipGroups = false;

  /** Decode every clip in these groups. Resolves when all are ready (or failed). */
  async loadGroups(names: string[], base = import.meta.env.BASE_URL): Promise<void> {
    await this.load(base);
    if (this.skipGroups) return;
    await Promise.all(
      names.map((name) => {
        let p = this.groups.get(name);
        if (!p) {
          p = this.decodeGroup(name, base);
          this.groups.set(name, p);
        }
        return p;
      }),
    );
  }

  private async decodeGroup(name: string, base: string): Promise<void> {
    const ctx = getAudioContext();
    if (!ctx) return;
    const lines = [...this.lines.values()].filter((l) => l.group === name);
    await Promise.all(lines.map((line) => this.request(ctx, line, base, false)));
  }

  /**
   * One queue for every clip, `DECODE_SLOTS` fetching and decoding at a time
   * (decodeAudioData on hundreds at once stalls the frame). A line about to be
   * said (`ensure`) goes to the front and shares a decode already under way.
   * Item 062: each group used to decode in its own batches of 12, so an episode's
   * six or more groups put 70-odd fetches ahead of the line being said, past
   * VoiceBus's ENSURE_TIMEOUT_MS: the caption showed and nothing was said.
   */
  private request(ctx: AudioContext, line: VoiceLine, base: string, urgent: boolean): Promise<void> {
    // A caption-only line (no manifest, M19) has no clip to fetch.
    if (this.buffers.has(line.id) || !line.audio) return Promise.resolve();
    const known = this.jobs.get(line.id);
    if (known) {
      const i = this.waiting.indexOf(known);
      if (urgent && i > 0) this.waiting.unshift(...this.waiting.splice(i, 1));
      // One already under way keeps the priority it was fetched at (`low` for a group's clip): a fetch's cannot change.
      known.urgent ||= urgent;
      // Background clips wait for their own slots; asked for, it may take any free one now.
      if (urgent && i >= 0) this.pump();
      return known.done;
    }
    let settle = () => undefined as void;
    const done = new Promise<void>((resolve) => (settle = resolve));
    const job: DecodeJob = {
      id: line.id,
      group: line.group,
      urgent,
      done,
      cancel: () => {
        this.jobs.delete(line.id);
        settle();
      },
      run: async () => {
        // A fetch that never answers would hold its slot for good; past this it fails like any other.
        const abort = new AbortController();
        const timer = realTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
        try {
          // A line about to be said ahead of everything; a group's clips behind art and other lines.
          const response = await fetch(`${base}${line.audio}`, { signal: abort.signal, priority: job.urgent ? 'high' : 'low' } as RequestInit);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const bytes = await response.arrayBuffer();
          const buffer = await ctx.decodeAudioData(bytes);
          // A group retain() let go while this was under way stays let go, unless a line asked for it.
          if (job.urgent || this.groups.has(line.group)) this.buffers.set(line.id, buffer);
          this.failed.delete(line.id);
        } catch (error) {
          this.failed.add(line.id);
          console.warn(`voice: could not decode ${line.id}`, error);
        } finally {
          clearTimeout(timer);
          this.jobs.delete(line.id);
          settle();
        }
      },
    };
    this.jobs.set(line.id, job);
    if (urgent) this.waiting.unshift(job);
    else this.waiting.push(job);
    this.pump();
    return done;
  }

  /**
   * Start no new background decodes until `until` settles (item 065): while a
   * scene's art loads behind the Wait scene nothing is being said, and the
   * clips' fetches queued behind the pictures past their timeout. A line about
   * to be said (`ensure`) still goes.
   */
  pauseWhile(until: Promise<unknown>): void {
    const held = until.then(
      () => undefined,
      () => undefined,
    );
    this.paused = held;
    void held.then(() => {
      if (this.paused !== held) return;
      this.paused = null;
      this.pump();
    });
  }

  private paused: Promise<void> | null = null;

  private pump(): void {
    while (this.active < DECODE_SLOTS && this.waiting.length) {
      // Urgent jobs are at the front: past them, background clips wait for the art (pauseWhile) and their share of the slots.
      const urgent = this.waiting[0]!.urgent;
      if (!urgent && (this.paused || this.background >= BACKGROUND_SLOTS)) return;
      const job = this.waiting.shift()!;
      this.active++;
      if (!urgent) this.background++;
      void job.run().finally(() => {
        this.active--;
        if (!urgent) this.background--;
        this.pump();
      });
    }
  }

  /** Background (not urgent) jobs under way: at most BACKGROUND_SLOTS. */
  private background = 0;

  /** Where a line's audio stands, for the bug-hunt checker's silent-line reason. */
  state(id: string): 'ready' | 'queued' | 'decoding' | 'failed' | 'none' {
    if (this.buffers.has(id)) return 'ready';
    const job = this.jobs.get(id);
    if (job) return this.waiting.includes(job) ? 'queued' : 'decoding';
    if (this.failed.has(id)) return 'failed';
    return 'none';
  }

  /**
   * Forget the decoded audio of every group not in `keep` (core and phonics
   * always stay). A new episode's narrator is ~500 clips, 110-170 MB decoded,
   * and nothing was ever freed: a long sitting with varied allies held over a
   * gigabyte (item 039). A group dropped here decodes again if it is needed.
   */
  retain(keep: string[]): void {
    const k = new Set([...keep, 'core', 'phonics']);
    for (const name of [...this.groups.keys()]) {
      if (k.has(name)) continue;
      this.groups.delete(name);
      for (const line of this.lines.values()) if (line.group === name) this.buffers.delete(line.id);
      // Not yet started: drop them, or they would decode a group just let go. Not one a line
      // asked for (`ensure`, urgent): cancelled, its ensure settled with nothing decoded and the
      // line played silent with no warning (item 150). It decodes and is kept, as in flight.
      for (const job of this.waiting.filter((j) => j.group === name && !j.urgent)) {
        this.waiting.splice(this.waiting.indexOf(job), 1);
        job.cancel();
      }
    }
  }

  get(id: string): VoiceLine | undefined {
    return this.lines.get(id);
  }

  has(id: string): boolean {
    return this.lines.has(id);
  }

  /** Decoded and playable right now. */
  ready(id: string): boolean {
    return this.buffers.has(id);
  }

  /** Make sure one line is decoded, ahead of any group still decoding. */
  async ensure(id: string, base = import.meta.env.BASE_URL): Promise<void> {
    const line = this.lines.get(id);
    const ctx = getAudioContext();
    if (line && ctx) await this.request(ctx, line, base, true);
  }

  /**
   * A letter sound cut for the Stretchy Bridge (item 054, src/audio/holdSound.ts):
   * held (its steady part stretched once to `heldMs`) or once (no schwa);
   * either plays once, nothing loops (item 090).
   * Worked out from the decoded clip the first time, and again if the clip is
   * decoded anew, so a recording that replaces a placeholder is cut
   * by its own shape. A held sound is `heldMs` long in all (the bridge
   * passes BRIDGE.stretchMs). Null until the line is decoded.
   */
  held(id: string, mode: HoldMode, heldMs: number): AudioBuffer | null {
    const ctx = getAudioContext();
    const buffer = this.buffers.get(id);
    if (!ctx || !buffer) return null;
    let cuts = this.cuts.get(buffer);
    if (!cuts) this.cuts.set(buffer, (cuts = {}));
    const key = `${mode}:${heldMs}`;
    const done = cuts[key];
    if (done) return done;
    const x = buffer.getChannelData(0);
    const plan = holdPlan(x, buffer.sampleRate, mode);
    const data = holdSamples(x, plan, buffer.sampleRate, heldMs);
    const out = ctx.createBuffer(1, data.length, buffer.sampleRate);
    out.copyToChannel(data, 0);
    cuts[key] = out;
    return out;
  }

  private readonly cuts = new WeakMap<AudioBuffer, Record<string, AudioBuffer>>();

  /** Start a clip; null when there is nothing to play (callers time the caption themselves). */
  play(id: string): VoicePlayback | null {
    const ctx = getAudioContext();
    const buffer = this.buffers.get(id);
    if (!ctx || !buffer) return null;
    unlockAudio();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
    return new VoicePlayback(ctx, source, buffer.duration);
  }
}

export class VoicePlayback {
  private readonly startedAt: number;
  private stopped = false;
  readonly ended: Promise<void>;

  constructor(
    private readonly ctx: AudioContext,
    private readonly source: AudioBufferSourceNode,
    readonly length: number,
  ) {
    this.startedAt = ctx.currentTime;
    this.ended = new Promise((resolve) => {
      source.onended = () => resolve();
    });
  }

  get time(): number {
    return this.stopped ? 0 : this.ctx.currentTime - this.startedAt;
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    try {
      this.source.stop();
    } catch {
      // Already ended.
    }
  }
}

/** One bank for the whole game. */
export const voiceBank = new VoiceBank();
