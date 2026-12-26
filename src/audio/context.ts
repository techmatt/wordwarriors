/**
 * One AudioContext for the whole game.
 *
 * Chimes and voice share it deliberately: it is the thing a browser gates
 * behind a user gesture, so one context means one unlock to get right, and
 * `currentTime` on it is the clock the word highlighting rides on.
 */

import { realTimeout } from '../realTime';

let ctx: AudioContext | null = null;

export function getAudioContext(): AudioContext | null {
  if (ctx) return ctx;

  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

/**
 * Browsers start an AudioContext suspended until a user gesture. Call this from
 * any input handler; it is cheap and safe to call repeatedly.
 */
export function unlockAudio(): void {
  // Held (a hidden tab, the menu): it is let go by who holds it.
  if (held) return;
  const c = getAudioContext();
  if (c && c.state === 'suspended') void c.resume().catch(() => undefined);
}

/** Who may hold the context: a hidden tab (item 080), the escape menu (src/menu/pause.ts). It sleeps till both have let go. */
type Holder = 'tab' | 'menu';
const holders = new Set<Holder>();

/** Set while somebody holds the context, until it has resumed; `live`: it was running. */
let held: { done: Promise<void>; release: () => void; live: boolean } | null = null;

/**
 * The tab went hidden (Phaser's HIDDEN, item 080), or the menu opened: the context sleeps with the
 * game loop, so the voice, chimes and music wait with the picture.
 */
export function holdAudio(by: Holder): void {
  const c = getAudioContext();
  if (!c) return;
  holds++;
  holders.add(by);
  if (!held) {
    let release = () => undefined as void;
    held = { done: new Promise<void>((r) => (release = r)), release: () => release(), live: c.state === 'running' };
  }
  // Not yet unlocked (started from the pad alone: Chrome counts no pad press as a gesture), nothing
  // plays, but the lines are captions on their own clocks: held all the same (hunt 12), or the
  // hub's story ran on through its captions while she was away.
  // Whatever its state says: the last letting go may still be under way.
  if (c.state !== 'closed') void c.suspend().catch(() => undefined);
}

/** Bumped by each hold, so a resume that ends after the tab hid again keeps the hold. */
let holds = 0;

/**
 * The tab is back (Phaser's VISIBLE), or the menu closed: resume, and let waiting lines start once it has (a second at most; at once where
 * nothing was playing yet). Resolves then, or at once while another still holds it.
 */
export function releaseAudio(by: Holder): Promise<void> {
  holders.delete(by);
  const h = held;
  if (!h || holders.size) return Promise.resolve();
  const at = holds;
  const end = () => {
    if (held !== h || holds !== at) return;
    held = null;
    h.release();
  };
  const resumed = getAudioContext()?.resume().catch(() => undefined) ?? Promise.resolve();
  return (h.live ? Promise.race([resumed, new Promise<void>((r) => realTimeout(r, 1000))]) : Promise.resolve()).then(end);
}

/** A hidden tab or the menu holds the audio: a line coming up now waits for `whenAudible()`. */
export function audioHeld(): boolean {
  return held !== null;
}

/** Resolves once nobody holds it and the context runs again (at once when nothing holds it). */
export function whenAudible(): Promise<void> {
  return held ? held.done : Promise.resolve();
}
