/**
 * Driving the game from Playwright through `window.__ww` only.
 *
 * Input goes through the virtual pad (`press`, `stick`), never the keyboard:
 * the keyboard's letters belong to spelling. Walking steers her character by
 * reading its position back each hop, like a child with a stick; the room
 * decides what is "near", so landing beside a spot is the same as for her.
 *
 * Patterns kept from Seraphina's harness: collect page errors and end every
 * test asserting none; wait for a state value `=== expected`, not just for one
 * being present; frame rates vary (the GPU holds about 56 fps in a battle,
 * software GL, `WW_GPU=0`, 11-30), so assert on state and counters, never on
 * displacement.
 */

import { expect, type Page } from '@playwright/test';

import { FRAMES, NO_BAG_COPY } from '../content/phonics/sentences';

import { REACH } from '../src/config';
import type { Button } from '../src/input/Controls';
import { CHOICES_PER_PART } from '../src/rules/moves';
import { STORE_KEY, STORE_VERSION, type ProgressData } from '../src/state/ProgressStore';
// Type-only (item 122): the scenes' own shapes, without loading Phaser in node. `WWState` is
// `snapshot()`'s declared return type (src/testHooks.ts), so the specs' shape cannot drift from it.
import type { TextInfo, WWHooks, WWState } from '../src/testHooks';

export type { TextInfo, WWState };

/** `window.__ww` as a type only: page.evaluate ships its callback into the page, so no node-side helper. */
export type WW = { __ww: WWHooks };

/** A browser test over about 10 s: the slow lane (`--grep @slow` matches the tag). */
export const SLOW = { tag: '@slow' };

/**
 * One of the few browser tests `npm test` runs after every change (item 079): the
 * title, the hub and a room, a few seconds each. Everything not SLOW is `npm run test:browser`.
 */
export const SMOKE = { tag: '@smoke' };

/**
 * A spec's screenshot helper: `shotIn('054')(page, 'clue')` writes tests/screenshots/054_clue.png
 * (the folder is ignored; docs/testing.md names its pairs_*, fights_* and story_* shots).
 */
export const shotIn = (prefix: string) => (page: Page, name: string) => page.screenshot({ path: `tests/screenshots/${prefix}_${name}.png` });

/**
 * Page errors, and the console warnings that count as errors: art drawn
 * before it loaded; with `voice` (the fight and pairs sweeps) a voice line asked
 * for that is not there or does not decode.
 */
export function collectErrors(page: Page, { voice = false }: { voice?: boolean } = {}): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // Art drawn before it loaded (item 065, src/art/ArtBank.ts): a gap on screen, so an error.
    if (m.type() === 'warning' && m.text().startsWith('art: not ready')) errors.push(m.text());
    if (voice && /^voice: (no line|could not decode)/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

/**
 * How fast the page's clocks run (`WW_SPEED`, default 5). Every clock the game
 * reads is scaled together: `performance.now`, `Date.now`, timers, the
 * animation-frame timestamp (so Phaser's loop, timers and tweens), and voice
 * clips play `speed` times faster, so they end in step with the timers that
 * wait for them. tests/episode.spec.ts boots one scene of each kind at 1, real time.
 */
export const SPEED = Number(process.env.WW_SPEED ?? 5);

/**
 * Test voice (item 083): by default `?voice=instant` (no audio; a line ends as soon as the
 * test's `state()` has reported it, its own length the backstop), since tests assert on line
 * ids, not audio. `boot(..., { voice: 'real' })` keeps real voice for a test about the voice
 * itself, its captions or real pacing; `WW_VOICE=real` keeps it for a whole run, and a file
 * that looks or listens (the bug-hunt checker, the shots) sets `VOICE.mode = 'real'`.
 */
export const VOICE = { mode: process.env.WW_VOICE ?? 'instant' };

/**
 * Install the clock warp before the page's scripts run (once per page; it survives reloads).
 * `__wwSetSpeed(k)` changes the factor mid-run (`setSpeed`): each clock is
 * rebased where it stands, so no clock jumps; timers already set keep their old rate.
 */
function warpClocks(k0: number): void {
  const w = window as unknown as { __wwSpeed?: number; __wwSetSpeed?: (k: number) => void };
  if (w.__wwSpeed) return;
  let k = k0;
  w.__wwSpeed = k;
  const pNow = performance.now.bind(performance);
  const dNow = Date.now;
  // Each clock reads base + (real - real at the last change) × k.
  let pReal = pNow();
  let pBase = pReal;
  let dReal = dNow();
  let dBase = dReal;
  const warp = (t: number) => pBase + (t - pReal) * k;
  w.__wwSetSpeed = (n: number) => {
    const p = pNow();
    const d = dNow();
    pBase = warp(p);
    pReal = p;
    dBase = dBase + (d - dReal) * k;
    dReal = d;
    k = n;
    w.__wwSpeed = n;
  };
  performance.now = () => warp(pNow());
  Date.now = () => dBase + (dNow() - dReal) * k;
  const setT = window.setTimeout.bind(window);
  const setI = window.setInterval.bind(window);
  // Network waits stay on the wall clock (`src/realTime.ts`, item 069).
  // tests/unit/realTime.test.ts checks this line's text.
  (window as unknown as { __wwRealSetTimeout: unknown }).__wwRealSetTimeout = setT;
  (window as unknown as { __wwRealNow: unknown }).__wwRealNow = pNow;
  (window as unknown as { setTimeout: unknown }).setTimeout = (fn: TimerHandler, ms = 0, ...a: unknown[]) => setT(fn, ms / k, ...a);
  (window as unknown as { setInterval: unknown }).setInterval = (fn: TimerHandler, ms = 0, ...a: unknown[]) => setI(fn, ms / k, ...a);
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => cb(warp(t)));
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: Parameters<AudioBufferSourceNode['start']>) {
    this.playbackRate.value *= k;
    return start.apply(this, a);
  };
}

/** Change the page's clock speed mid-run: from now on, timers, tweens and new voice clips at `k`. */
export async function setSpeed(page: Page, k: number): Promise<void> {
  await page.evaluate((n) => (window as unknown as { __wwSetSpeed(k: number): void }).__wwSetSpeed(n), k);
}

/**
 * Load the game with test hooks on (`?hooks=1` works in a production build too), its clocks at `speed`.
 * The cast is the fixed default episode (`cast=default`) unless the query asks for a draw (`seed=`, `cast=random`).
 */
export async function boot(page: Page, query = '', speed = SPEED, opts: { voice?: 'real' } = {}): Promise<void> {
  await page.addInitScript(warpClocks, speed);
  // No real pad plays along (hunt 14: a drifting stick on this machine walked her off to the wall mid-test);
  // a test's own stand-in pad, defined before `boot`, stays.
  await page.addInitScript(() => {
    if (!Object.hasOwn(navigator, 'getGamepads')) Object.defineProperty(navigator, 'getGamepads', { value: () => [], configurable: true });
  });
  const cast = /[?&](seed|cast)=/.test(query) ? '' : 'cast=default&';
  // The rooms play the sentence game unless the query asks for a game (`game=word_machine`) or the whole pool (`games=all`).
  const games = /[?&]games?=/.test(query) ? '' : 'games=sentence&';
  // Instant voice (item 083) unless the test asks for the real thing: a line ends once `state()` has seen it.
  // The bug-hunt checker's probe (`qa=1`) checks the caption box against what its line points at: real voice there too.
  const voice = opts.voice === 'real' || VOICE.mode === 'real' || /[?&](voice|qa)=/.test(query) ? '' : 'voice=instant&';
  await page.goto(`/${query ? `${query}&` : '?'}${cast}${games}${voice}hooks=1`);
  await page.waitForFunction(() => Boolean((window as unknown as { __ww?: unknown }).__ww));
  await page.mouse.click(20, 20);
}

export function state(page: Page): Promise<WWState> {
  return page.evaluate(() => (window as unknown as WW).__ww.state());
}

/** A second tab on the game's origin, without a second game: a stub page served by the route (it shares localStorage). */
export async function otherTab(page: Page): Promise<Page> {
  const other = await page.context().newPage();
  const blank = new URL('/__other_tab__', page.url()).href;
  await other.route(blank, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>other tab</title>' }));
  await other.goto(blank);
  return other;
}

/** Every visible Text in the running scenes. */
export function texts(page: Page): Promise<TextInfo[]> {
  return page.evaluate(() => (window as unknown as WW).__ww.texts());
}

export async function press(page: Page, button: string): Promise<void> {
  await page.evaluate((b) => (window as unknown as WW).__ww.input.press(b as Button), button);
}

/** A busy child: `button` pressed `n` times, `ms` apart. */
export async function mash(page: Page, button: string, ms: number, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await press(page, button);
    await page.waitForTimeout(ms);
  }
}

/** Whether minigame debug mode's DEBUG corner tag is up (src/input/debugKey.ts). */
export function debugTagShown(page: Page): Promise<boolean> {
  return page.evaluate(() => Boolean(document.getElementById('debug-tag')?.isConnected));
}

/**
 * The tab switched away (`hide`) or back, as a real switch tells the page (item 159, the one copy):
 * `document.hidden` and `visibilityState`, a `visibilitychange` (Phaser's HIDDEN / VISIBLE, which hold
 * and release the audio, src/main.ts) and the window's `blur` / `focus` (Phaser's loop, Controls' held
 * keys). A real hidden tab also stops animation frames; this does not.
 */
export async function setHidden(page: Page, hide: boolean): Promise<void> {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event(h ? 'blur' : 'focus'));
  }, hide);
}

/**
 * The virtual stick, held until the next call; with `forMs` let go after that long (wall clock) when none comes: a
 * driver that steers by looks lost her across the arena when a busy machine held up the next look (item 211).
 */
export async function stick(page: Page, x: number, y: number, forMs = 0): Promise<void> {
  await page.evaluate(
    ([sx, sy, ms]) => {
      const w = window as unknown as WW & { __stickHold?: number; __wwRealSetTimeout?: typeof setTimeout };
      const hold = (w.__stickHold = (w.__stickHold ?? 0) + 1);
      w.__ww.input.stick(sx!, sy!);
      if (ms) (w.__wwRealSetTimeout ?? setTimeout)(() => w.__stickHold === hold && w.__ww.input.stick(0, 0), ms);
    },
    [x, y, forMs],
  );
}

export async function typeLetter(page: Page, letter: string): Promise<void> {
  await page.evaluate((l) => (window as unknown as WW).__ww.type(l), letter);
}

/** Poll until `pred(state)` holds. */
export async function until(page: Page, pred: (s: WWState) => boolean, timeout = 60_000, what = 'condition'): Promise<WWState> {
  const start = Date.now();
  for (;;) {
    const s = await state(page);
    if (pred(s)) return s;
    if (Date.now() - start > timeout) throw new Error(`timed out waiting for ${what}; scene=${s.scene} room=${JSON.stringify(s.room?.round)} battle=${s.battle?.phase}`);
    // 20 ms (50 until item 202): with instant voice a line lasts until the next poll sees it.
    await page.waitForTimeout(Number(process.env.WW_POLL_MS ?? 20));
  }
}

/** Walk her character to (x, y) with the stick, re-aiming every hop. */
export async function walkTo(page: Page, x: number, y: number, close = 22): Promise<void> {
  await steer(page, x, y, close, (s) => {
    if (!s.room?.player) throw new Error(`no room to walk in (scene ${s.scene})`);
    return s.room.player;
  }, true, '');
}

/**
 * Steer whatever `at` reads back to (x, y) with the stick, re-aiming every hop;
 * `at` returning null stops. With `edge`, stuck near enough counts as arrival.
 */
async function steer(page: Page, x: number, y: number, close: number, at: (s: WWState) => { x: number; y: number } | null, edge: boolean, who: string): Promise<void> {
  const start = Date.now();
  let last = { x: NaN, y: NaN, at: Date.now() };
  // How far a hop at full stick really carried her: on a busy machine a hop is long, and at 5x speed she ran past the
  // spot and back until the time ran out (hunt 14: five of a sweep's eight stalls).
  let stride = 0;
  let was: { x: number; y: number; k: number } | null = null;
  for (;;) {
    const p = at(await state(page));
    if (!p) break;
    if (was) stride = Math.max(stride * 0.6, Math.hypot(p.x - was.x, p.y - was.y) / was.k);
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < close) {
      // There, and still there once the stick is let go: she walks on until the release lands, far on a busy
      // machine (hunt 14: a screenshot held it up, and green was pressed at another pad or picture).
      await stick(page, 0, 0);
      await page.waitForTimeout(80);
      const q = at(await state(page));
      if (!q || Math.hypot(x - q.x, y - q.y) < close * 2) return;
      if (Date.now() - start > 20_000) throw new Error(`${who}could not stop at ${x},${y}, only ${q.x},${q.y}`);
      was = null;
      continue;
    }
    // Pressed against the edge of the floor and near enough: that is arrival.
    if (edge) {
      // The first reading starts the clock (NaN never compares).
      if (Number.isNaN(last.x) || Math.hypot(p.x - last.x, p.y - last.y) > 1) last = { x: p.x, y: p.y, at: Date.now() };
      else if (Date.now() - last.at > 800 && d < 70) break;
    }
    if (Date.now() - start > 20_000) throw new Error(`${who}could not reach ${x},${y} from ${p.x},${p.y}`);
    // Slow down when close so a low frame rate does not overshoot.
    const k = Math.max(0.1, Math.min(d < 80 ? 0.35 : 1, stride ? (0.8 * d) / stride : 1));
    was = { x: p.x, y: p.y, k };
    await stick(page, (dx / d) * k, (dy / d) * k, 120);
    await page.waitForTimeout(40);
  }
  await stick(page, 0, 0);
  await page.waitForTimeout(80);
}

/**
 * Go to a spot by id, or the correct one (teleported by default, walked when `driver.walk`),
 * and press green once the room is listening.
 */
export async function choose(page: Page, id?: string): Promise<string> {
  await driver.before?.('room');
  const s = await until(page, (st) => Boolean(st.room && !st.room.locked && st.room.spots.some((sp) => (id ? sp.id === id : sp.correct === true))), 90_000, `spot ${id ?? 'correct'}`);
  const spot = s.room!.spots.find((sp) => (id ? sp.id === id : sp.correct === true))!;
  driver.busy++;
  try {
    if (driver.walk) await walkTo(page, spot.x, spot.y + 12);
    else await place(page, spot.x, spot.y + 12);
    let ready = await until(page, (st) => Boolean(st.room && !st.room.locked), 30_000, 'room unlocked');
    // Walking, she may have drifted off it meanwhile (hunt 11: five hub doors stalled with her 110-170 px off, a
    // pad's drift the likeliest cause, docs/tools.md "A game controller plugged in can play along"): back on.
    for (let k = 0; k < 3 && driver.walk; k++) {
      const p = ready.room?.player;
      if (!p || Math.hypot(p.x - spot.x, p.y - spot.y) < 80) break;
      await walkTo(page, spot.x, spot.y + 12);
      ready = await until(page, (st) => Boolean(st.room && !st.room.locked), 30_000, 'room unlocked');
    }
    await press(page, 'green');
    // One frame for the press to land before a busy child's yellow may lock the room again.
    await page.waitForTimeout(150);
  } finally {
    driver.busy--;
  }
  return spot.id;
}

/**
 * Teleport her (item 083, `__ww.place`): in a room, or her hero in an open move choice. `choose`
 * and the move choice land this way unless `driver.walk` is set (the bug-hunt checker, the
 * real-time scene tests); tests about walking steer with `walkTo` and `stick`.
 */
export async function place(page: Page, x: number, y: number): Promise<void> {
  const ok = await page.evaluate(([px, py]) => (window as unknown as WW).__ww.place(px!, py!), [x, y]);
  if (!ok) throw new Error(`nothing to place at ${x},${y}`);
  // A frame for the room to see her there (its nearest spot, the green dot).
  await page.waitForTimeout(60);
}

/**
 * The driver is about to press green on an answer (`choose`, the read-along):
 * the bug-hunt checker's busy child (item 069) holds its yellow meanwhile, or
 * a replay it starts would lock the room just as green lands, a hop and no
 * answer, and the driver would wait for an answer that never comes.
 * `before` runs ahead of each answer: the checker's slow child (hunt 15, `qa/slowChild.ts`).
 */
export const driver: { busy: number; walk: boolean; before?: ((kind: 'room' | 'pad') => Promise<void>) | undefined } = { busy: 0, walk: false };

/**
 * Play a battle part, answering each move choice; `wrongFirst` picks a wrong
 * pad the first time, which holds the choice open until the right one.
 * `answered.picks` counts the move choices it answered (a bag throw's is `throwPicks`).
 */
export async function playBattle(page: Page, part: number, wrongFirst = false, answered = { picks: 0 }): Promise<WWState> {
  // One driver: from here the throw choices are answered below, not by `throwAtOnce` (its greens for the rest go on).
  await page.evaluate(() => ((window as unknown as { __throwing?: string }).__throwing &&= 'greens'));
  let first = true;
  for (;;) {
    const s = await until(page, (st) => st.scene !== 'Battle' || Boolean(st.battle?.choice), 180_000, `battle ${part} choice or end`);
    if (s.scene !== 'Battle') return s;
    const open = await until(page, (st) => st.scene !== 'Battle' || Boolean(st.battle?.choice?.open), 60_000, 'choice open');
    if (open.scene !== 'Battle') return open;
    const c = open.battle!.choice!;
    if (wrongFirst && first) {
      await pickPad(page, c.words.find((w) => w !== c.right)!);
      // A miss keeps the choice: it closes for the partner's line, then opens again.
      await until(page, (st) => st.battle?.choice?.misses === 1, 10_000, 'the miss counted');
    }
    first = false;
    await pickPad(page, c.right);
    if (c.kind !== 'throw') answered.picks++;
    await until(page, (st) => st.battle?.choice?.right !== c.right, 30_000, 'choice closed');
  }
}

/** A move choice is open (or the little word's), not a throw out of the bag (item 209). */
export const moveOpen = (st: WWState): boolean => Boolean(st.battle?.choice?.open) && st.battle!.choice!.kind !== 'throw';

/**
 * From now on the bag is thrown as it comes up, for a test about something else: each throw choice picked right
 * (item 209), and her green for a charged word and the counter (item 207), as a child who reads fast would.
 */
export async function throwAtOnce(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as WW & { __throwing?: 'all' | 'greens' };
    const on = Boolean(w.__throwing);
    w.__throwing = 'all';
    if (on) return;
    setInterval(() => {
      const b = w.__ww.state().battle;
      const c = b?.choice;
      if (c?.open && c.kind === 'throw' && w.__throwing === 'all') {
        const pad = c.spots.find((p) => p.word === c.right)!;
        const there = b!.me && Math.hypot(b!.me.x - pad.x, b!.me.y - pad.y) < 10;
        if (there) w.__ww.input.press('green');
        else w.__ww.place(pad.x, pad.y);
      } else if (b?.herWord) w.__ww.input.press('green');
    }, 50);
  });
}

/**
 * A battle's next `n` move choices picked right as they open (item 207: the first comes straight after the intro),
 * then the fight on again, the bag thrown by itself from here (`throwAtOnce`).
 */
export async function pastPicks(page: Page, n = 1): Promise<WWState> {
  await throwAtOnce(page);
  for (let i = 0; i < n; i++) {
    const s = await until(page, moveOpen, 60_000, `move choice ${i + 1}`);
    await pickPad(page, s.battle!.choice!.right);
    await until(page, (st) => !st.battle?.choice, 30_000, 'the choice closed');
  }
  return until(page, (st) => st.battle?.phase === 'fight', 30_000, 'the fight');
}

/**
 * `run` in every stretch of fight with the villain on stage and no status on it, the choices between answered right,
 * until it returns true. False: the battle ended first. Since item 207 a choice can open at any moment, so what it
 * cuts into has to be tried again.
 */
export async function inTheFight(page: Page, run: () => Promise<boolean>): Promise<boolean> {
  await throwAtOnce(page);
  for (;;) {
    const s = await until(
      page,
      (x) => x.scene !== 'Battle' || x.battle?.phase === 'end' || moveOpen(x) || (x.battle?.phase === 'fight' && Boolean(x.battle.villains[0]?.onStage) && !x.battle.villains[0]!.status),
      60_000,
      'the fight, or a choice',
    );
    if (s.scene !== 'Battle' || s.battle?.phase === 'end') return false;
    if (moveOpen(s)) {
      await pickPad(page, s.battle!.choice!.right);
      await until(page, (x) => !x.battle?.choice, 30_000, 'the choice closed');
    } else if (await run()) return true;
  }
}

/**
 * A word's effect cast from her hero at `mult` times its power (`__ww.cast`), in `inTheFight`: `landed` once `status`
 * is on the villain, `cut` when the fight stopped first (a choice), `missed` after 240 frames of neither. Watched every
 * frame in the page: at a sweep's speed a pig lasts half a second, and a stalled machine's poll misses it.
 */
export function castLands(page: Page, word: string, mult: number, status: string): Promise<'landed' | 'cut' | 'missed'> {
  return page.evaluate(
    ([id, power, kind]) =>
      new Promise<'landed' | 'cut' | 'missed'>((done) => {
        const ww = (window as unknown as WW).__ww;
        ww.cast(id, power);
        let frames = 0;
        const look = (): void => {
          const b = ww.state().battle;
          // Its own status: the choice's super and the thrown things leave theirs too.
          if (b?.villains[0]?.status === kind) done('landed');
          else if (b?.phase !== 'fight') done('cut');
          else if (++frames > 240) done('missed');
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
    [word, mult, status] as const,
  );
}

/** In a move choice: onto a word's pad (teleported, or walked when `driver.walk`) and press green until the pick is taken. */
export async function pickPad(page: Page, word: string): Promise<void> {
  await driver.before?.('pad');
  const asked = (await state(page)).battle!.choice!;
  const pad = asked.spots.find((sp) => sp.word === word)!;
  /** This choice is over: none is up, or the next one already is (two volleys on end, and a slow poll between them saw neither). */
  const over = (st: WWState) => st.battle?.choice?.right !== asked.right;
  if (driver.walk) await walkHeroTo(page, pad.x, pad.y);
  else await place(page, pad.x, pad.y);
  // Green is ignored while a line plays (the choice closes for it): wait for
  // it to open again, then press.
  for (let tries = 0; ; tries++) {
    const now = await until(page, (st) => !st.battle?.choice || st.battle.choice.open, 30_000, 'choice open again');
    if (!now.battle?.choice || over(now)) return;
    const misses = now.battle.choice.misses;
    // Back onto the pad first if anything moved her while the choice was closed for a line
    // (item 092, M20: twice she was found off the pad, once 118 px away, and every green missed).
    if (!driver.walk && tries > 0) await place(page, pad.x, pad.y);
    // Walking, she may never have set off: the walk ends at once when the choice is missing for a
    // frame (hunt 7: a sea tug's JAB 126 px away, green pressed from her station five times; pads
    // used to open within her reach, which hid it).
    if (driver.walk && now.battle.me && Math.hypot(now.battle.me.x - pad.x, now.battle.me.y - pad.y) > 60) await walkHeroTo(page, pad.x, pad.y);
    await press(page, 'green');
    // Taken: the choice closed (right) or counted a miss (wrong). Anything
    // else was the idle re-prompt closing it first: press again.
    const taken = await until(page, (st) => over(st) || st.battle!.choice!.misses !== misses, 2_000, 'green taken').catch(() => null);
    // The right word meant, and a miss counted: walking, she had strayed onto another pad (hunt 14: a screenshot held
    // up the stick's release, and the driver took SWIM's miss for SWISH and waited for ever). Back, and again.
    const strayed = driver.walk && taken?.battle?.choice?.right === word;
    if (taken && !strayed) return;
    if (tries > 4) {
      // Where she stood against the pad (item 092: a sea tug's choice stalled here).
      const b = (await state(page)).battle;
      const scenes = await page.evaluate(() => (window as unknown as WW).__ww.scenes?.() ?? []);
      throw new Error(`green on the pad never picked: ${word} at ${pad.x},${pad.y}; her hero at ${JSON.stringify(b?.me)}; pads ${JSON.stringify(b?.choice?.spots)}; open ${b?.choice?.open}; running ${scenes.join(', ')}`);
    }
    await page.waitForTimeout(200);
  }
}

/** Walk her battle hero (on real time, in the move choice) onto (x, y), re-aiming every hop. */
async function walkHeroTo(page: Page, x: number, y: number, close = 20): Promise<void> {
  await steer(page, x, y, close, (s) => (s.battle?.choice && s.battle.me) || null, false, 'hero ');
}

/**
 * Take the sentence room to its key word: wait for pass `read` (or `find`,
 * when it is already there), then her one green, which reads the sentence and
 * sounds out the key word (item 085); pressed again only if the press was not
 * taken. Returns once the pass is `find`; a sentence with a gap (item 206) goes there by itself.
 */
export async function readToKeyWord(page: Page): Promise<WWState> {
  for (let guard = 0; guard < 10; guard++) {
    const s = await until(
      page,
      (st) => st.scene === 'SentenceRoom' && Boolean(st.room?.sentence) && (st.room!.sentence!.pass === 'find' || (st.room!.sentence!.pass === 'read' && !st.room!.locked)),
      90_000,
      'sentence read pass',
    );
    const sent = s.room!.sentence!;
    if (sent.pass === 'find') return s;
    driver.busy++;
    try {
      await press(page, 'green');
      await until(page, (st) => st.room?.sentence?.pass !== 'read' || st.room.sentence.readLit.length > 0, 10_000, 'the read under way');
    } finally {
      driver.busy--;
    }
  }
  throw new Error('her read never reached the key word');
}

/** The attic's first task (item 207): the note's little word found, so its last word stands clear and its pictures are up. */
export async function mendNote(page: Page): Promise<WWState> {
  await readToKeyWord(page);
  await choose(page);
  await until(page, (st) => st.room?.sentence?.nth === 1, 60_000, 'the note mended');
  return readToKeyWord(page);
}

/**
 * In a sentence room's find pass: wait for the objects, choose a wrong one, and
 * wait for the retry to open (`pauseMs` first, the bug-hunt checker's beat).
 */
export async function chooseWrong(page: Page, pauseMs = 0): Promise<void> {
  const ready = await until(page, (st) => Boolean(st.room && !st.room.locked && st.room.spots.some((sp) => sp.correct === false)), 60_000, 'objects up');
  const bad = ready.room!.spots.find((sp) => sp.correct === false)!;
  await choose(page, bad.id);
  if (pauseMs) await page.waitForTimeout(pauseMs);
  await until(page, (st) => st.room?.sentence?.pass === 'find' && !st.room.locked, 60_000, 'retry open');
}

/**
 * How `playRoom` and `playSentenceRoom` play a room: `wrongFirst` a wrong answer
 * first (a wrong object, a silly tile, a wrong picture); in a sentence
 * room `idleMs` standing still once the key word is reached, and `wrongPauseMs`
 * after the wrong object (`chooseWrong`).
 */
export interface RoomPlay {
  wrongFirst?: boolean;
  idleMs?: number;
  wrongPauseMs?: number;
}

/**
 * Play one sentence room, both its tasks (item 207: a side room's two sentences, the attic's note mended
 * and then read): each time read along to the key word, go to the right object (`choose`), green; then
 * wait until she is out of the room. Returns the key words, each once.
 */
export async function playSentenceRoom(page: Page, opts: RoomPlay = {}): Promise<string[]> {
  const first = await until(page, (st) => st.scene === 'SentenceRoom' && Boolean(st.room?.sentence), 30_000, 'sentence room');
  const { nth, of } = first.room!.sentence!;
  const keys = new Set<string>();
  for (let i = nth; i < of; i++) {
    await until(page, (st) => st.room?.sentence?.nth === i, 60_000, `task ${i} of the sentence room`);
    const s = await readToKeyWord(page);
    keys.add(s.room!.sentence!.key);
    if (opts.idleMs && i === nth) await page.waitForTimeout(opts.idleMs);
    if (opts.wrongFirst) await chooseWrong(page, opts.wrongPauseMs);
    // Already standing at it as its sounds play, a green is not taken till they are done: no dot (hunt 15).
    await until(page, (st) => Boolean(st.room && (st.room.locked || st.room.dot || !st.room.spots.some((p) => p.correct && Math.hypot(p.x - st.room!.player.x, p.y - st.room!.player.y) < REACH))), 30_000, 'the picture she stands at open');
    await choose(page);
    await until(page, (st) => st.scene !== 'SentenceRoom' || st.room?.sentence?.pass === 'done' || (st.room?.sentence?.nth ?? 0) > i, 30_000, `task ${i} answered`);
  }
  await until(page, (st) => st.scene !== 'SentenceRoom', 60_000, `out of the ${[...keys].join(' and ')} room`);
  return [...keys];
}

/**
 * Play the word machine: each round, go to the tile that makes the
 * picture's word (`choose`) and press green; with `wrongFirst`, a silly tile first,
 * which holds the round until the right one. Returns the words built.
 */
export async function playWordMachine(page: Page, wrongFirst = false): Promise<string[]> {
  const first = await until(page, (s) => s.scene === 'WordMachine' && Boolean(s.room?.machine), 30_000, 'word machine');
  const rounds = first.room!.machine!.rounds;
  // From the round it is on (back from F9 mid-visit, words already built stay built).
  for (let i = first.room!.machine!.index; i < rounds.length; i++) {
    const word = rounds[i]!;
    const s = await until(page, (st) => st.room?.machine?.index === i && st.room.machine.phase === 'pick' && !st.room.locked, 90_000, `round ${i} (${word}) open`);
    const tiles = s.room!.machine!.tiles;
    const right = tiles.find((t) => t.makes === word)!;
    if (wrongFirst && i === first.room!.machine!.index) {
      const silly = tiles.find((t) => !t.real)!;
      await choose(page, `tile_${silly.letter}`);
      await until(page, (st) => (st.room?.machine?.misses ?? 0) > 0 && st.room!.machine!.phase === 'pick' && !st.room!.locked, 60_000, 'silly word said, round open again');
    }
    await choose(page, `tile_${right.letter}`);
    await until(page, (st) => st.scene !== 'WordMachine' || (st.room?.machine?.index ?? 0) > i || st.room?.machine?.phase === 'done', 60_000, `${word} built`);
  }
  await until(page, (st) => st.scene !== 'WordMachine', 60_000, 'out of the word machine');
  return rounds;
}

/** Dad's buttons (item 053): `yes` is key 2, `no` key 1, through the hooks. */
export async function dad(page: Page, a: 'yes' | 'no'): Promise<void> {
  await page.evaluate((v) => (window as unknown as WW).__ww.dad(v), a);
}

/** Dad lock (`__ww.dadLock`): set it on or off, or with no `on` just read it. Returns whether it is on. */
export function dadLock(page: Page, on?: boolean): Promise<boolean> {
  return page.evaluate((v) => (window as unknown as WW).__ww.dadLock(v), on);
}

/** F9 to the grown-ups page and red back out of it; the caller waits for where she lands. */
export async function toParentAndBack(page: Page): Promise<void> {
  await page.keyboard.press('F9');
  await until(page, (s) => s.scene === 'Parent', 10_000, 'parent');
  await press(page, 'red');
}

/** From the recap towards the victory scene (item 207): its cards turned as they wait, the rest said (`hush` speeds it, line by line), then green. */
export async function pastRecap(page: Page, hush = false): Promise<void> {
  await expect
    .poll(() => page.evaluate((h) => {
      const ww = (window as unknown as WW).__ww;
      if (h) ww.hush();
      // Each card waits for her green a while (item 207).
      if (ww.state().recapTurn) ww.input.press('green');
      return ww.state().recapDone;
    }, hush), { timeout: 120_000 })
    .toBe(true);
  await press(page, 'green');
}

/**
 * From the victory recap (or the victory scene already) to THE END (item 085): past the recap
 * (`pastRecap`), and through the victory scene (F2 with `hush`).
 * Returns THE END's state once Dad's 2 is waiting there.
 */
export async function toTheEnd(page: Page, { hush = false } = {}): Promise<WWState> {
  const at = await until(page, (s) => ['Victory', 'Ending', 'TheEnd'].includes(s.scene), 60_000, 'the recap');
  if (at.scene === 'Victory') await pastRecap(page, hush);
  await until(page, (s) => s.scene === 'Ending' || s.scene === 'TheEnd', 30_000, 'the victory scene');
  if (hush) await page.keyboard.press('F2');
  return until(page, (s) => s.scene === 'TheEnd' && Boolean(s.theEnd?.dad), 60_000, 'THE END');
}

/** The recap, THE END, then Dad's 2 (item 085: the only way on): a fresh episode at the title. */
export async function playAgain(page: Page, opts: { hush?: boolean } = {}): Promise<WWState> {
  await toTheEnd(page, opts);
  await page.keyboard.press('Digit2');
  return until(page, (s) => s.scene === 'Title', 30_000, 'the title again');
}

/** Play Charge the Spell: each round's runes charge by themselves, then her green casts the word (it casts itself if the press comes late). */
async function playChargeRoom(page: Page): Promise<string[]> {
  const first = await until(page, (s) => s.scene === 'ChargeRoom' && Boolean(s.room?.charge), 30_000, 'charge room');
  const { words } = first.room!.charge!;
  for (let i = first.room!.charge!.round; i < words.length; i++) {
    const past = (st: WWState) => st.scene !== 'ChargeRoom' || (st.room?.charge?.round ?? 0) > i || st.room?.charge?.phase === 'done';
    const at = await until(page, (st) => past(st) || st.room?.charge?.phase === 'cast', 90_000, `${words[i]} ready to cast`);
    if (at.room?.charge?.phase === 'cast') await press(page, 'green');
    await until(page, past, 60_000, `${words[i]} cast`);
  }
  await until(page, (st) => st.scene !== 'ChargeRoom', 60_000, 'out of the charge room');
  return words;
}

/** Slide her across the Stretchy Bridge (item 054): the stick held right until she is on the far bank. */
export async function slideAcross(page: Page, speed = 1): Promise<void> {
  const start = Date.now();
  for (;;) {
    const s = await state(page);
    const b = s.room?.bridge;
    // A hint or a repeat asked for on the way (yellow, a busy child): she stands, then walks on.
    const waits = b?.phase === 'replay';
    if (!b || (b.phase !== 'slide' && !waits) || (s.room?.player.x ?? 0) > 935) break;
    if (Date.now() - start > 30_000) throw new Error(`could not cross the bridge from ${s.room?.player.x}`);
    await stick(page, waits ? 0 : speed, 0);
    await page.waitForTimeout(60);
  }
  await stick(page, 0, 0);
}

/**
 * Play the Stretchy Bridge (item 054): for each word, slide across, then
 * the right picture; with `wrongFirst`, a
 * wrong picture first on the first word (it is sounded out, she slides
 * again). Returns the words read (each a battle item).
 */
export async function playBridgeRoom(page: Page, wrongFirst = false): Promise<string[]> {
  const first = await until(page, (s) => s.scene === 'BridgeRoom' && Boolean(s.room?.bridge), 30_000, 'bridge room');
  const words = first.room!.bridge!.words;
  let wrong = wrongFirst;
  for (let i = first.room!.bridge!.index; i < words.length; i++) {
    for (;;) {
      const s = await until(page, (st) => st.scene !== 'BridgeRoom' || (st.room?.bridge?.index === i && st.room.bridge.phase === 'slide' && !st.room.locked), 90_000, `bridge ${i} (${words[i]}) ready`);
      if (s.scene !== 'BridgeRoom') return words;
      await slideAcross(page);
      const at = await until(page, (st) => st.room?.bridge?.phase === 'pick' && !st.room.locked, 60_000, `far bank of ${words[i]}`);
      if (wrong) {
        wrong = false;
        const other = at.room!.bridge!.pictures.find((w) => w !== words[i])!;
        await choose(page, other);
        continue;
      }
      await choose(page, words[i]);
      await until(page, (st) => st.scene !== 'BridgeRoom' || (st.room?.bridge?.index ?? 0) > i || st.room?.bridge?.phase === 'done', 60_000, `${words[i]} read`);
      break;
    }
  }
  await until(page, (st) => st.scene !== 'BridgeRoom', 60_000, 'out of the bridge room');
  return words;
}

/**
 * Play the Shape-Shifter (item 096): each link's right picture or stone;
 * with `wrongFirst`, a wrong one first on the first link (sounded out, then
 * she picks again). Returns the words read (each a battle item).
 */
async function playShifterRoom(page: Page, wrongFirst = false): Promise<string[]> {
  const first = await until(page, (s) => s.scene === 'ShifterRoom' && Boolean(s.room?.shifter), 30_000, 'shifter room');
  const words = first.room!.shifter!.words;
  let wrong = wrongFirst;
  for (let i = first.room!.shifter!.index; i < words.length; i++) {
    const s = await until(page, (st) => st.scene !== 'ShifterRoom' || (st.room?.shifter?.index === i && st.room.shifter.phase === 'pick' && !st.room.locked), 90_000, `link ${i} (${words[i]}) ready`);
    if (s.scene !== 'ShifterRoom') return words;
    if (wrong) {
      wrong = false;
      await choose(page, s.room!.spots.find((sp) => sp.correct === false)!.id);
      await until(page, (st) => st.room?.shifter?.phase === 'pick' && !st.room.locked && st.room.shifter.misses > 0, 60_000, 'miss sounded out');
    }
    await choose(page);
    await until(page, (st) => st.scene !== 'ShifterRoom' || (st.room?.shifter?.index ?? 0) > i || st.room?.shifter?.phase === 'done', 60_000, `${words[i]} read`);
  }
  await until(page, (st) => st.scene !== 'ShifterRoom', 60_000, 'out of the shifter room');
  return words;
}

/**
 * Play the rhyme room (item 139): each round's right picture; with
 * `wrongFirst`, a wrong one first on the first round (the rhyme said again,
 * then she picks again). Returns the words read (each a battle item).
 */
async function playRhymeRoom(page: Page, wrongFirst = false): Promise<string[]> {
  const first = await until(page, (s) => s.scene === 'RhymeRoom' && Boolean(s.room?.rhyme), 30_000, 'rhyme room');
  const words = first.room!.rhyme!.words;
  let wrong = wrongFirst;
  for (let i = first.room!.rhyme!.index; i < words.length; i++) {
    const s = await until(page, (st) => st.scene !== 'RhymeRoom' || (st.room?.rhyme?.index === i && st.room.rhyme.phase === 'pick' && !st.room.locked), 90_000, `round ${i} (${words[i]}) ready`);
    if (s.scene !== 'RhymeRoom') return words;
    if (wrong) {
      wrong = false;
      await choose(page, s.room!.spots.find((sp) => sp.correct === false)!.id);
      await until(page, (st) => st.room?.rhyme?.phase === 'pick' && !st.room.locked && st.room.rhyme.misses > 0, 60_000, 'miss rhymed again');
    }
    await choose(page);
    await until(page, (st) => st.scene !== 'RhymeRoom' || (st.room?.rhyme?.index ?? 0) > i || st.room?.rhyme?.phase === 'done', 60_000, `${words[i]} read`);
  }
  await until(page, (st) => st.scene !== 'RhymeRoom', 60_000, 'out of the rhyme room');
  return words;
}

/**
 * Play whichever game the room has: a sentence room (its key words), the word
 * machine (every word built), Charge the Spell (its two words), the Stretchy
 * Bridge, the Shape-Shifter or the rhyme room (every word read); `opts` as `RoomPlay` says.
 */
export async function playRoom(page: Page, opts: RoomPlay = {}): Promise<string[]> {
  const s = await until(
    page,
    (st) =>
      (st.scene === 'SentenceRoom' && Boolean(st.room?.sentence)) ||
      (st.scene === 'WordMachine' && Boolean(st.room?.machine)) ||
      (st.scene === 'ChargeRoom' && Boolean(st.room?.charge)) ||
      (st.scene === 'BridgeRoom' && Boolean(st.room?.bridge)) ||
      (st.scene === 'ShifterRoom' && Boolean(st.room?.shifter)) ||
      (st.scene === 'RhymeRoom' && Boolean(st.room?.rhyme)),
    30_000,
    'a side room',
  );
  if (s.scene === 'ChargeRoom') return playChargeRoom(page);
  if (s.scene === 'BridgeRoom') return playBridgeRoom(page, opts.wrongFirst);
  if (s.scene === 'ShifterRoom') return playShifterRoom(page, opts.wrongFirst);
  if (s.scene === 'RhymeRoom') return playRhymeRoom(page, opts.wrongFirst);
  return s.scene === 'WordMachine' ? playWordMachine(page, opts.wrongFirst) : playSentenceRoom(page, opts);
}

/**
 * The bedroom: wait for the news to be told and the door to open, then walk
 * out of it, and (unless `grab: false`) through the entry hall's warm-up too
 * (item 033), so the caller lands where the quest starts.
 */
export async function leaveBedroom(page: Page, opts: { grab?: boolean } = {}): Promise<void> {
  await until(page, (s) => s.scene === 'Bedroom' && s.room?.round === 'bedroom:door', 90_000, 'bedroom door open');
  await choose(page, 'door');
  const s = await until(page, (st) => st.scene !== 'Bedroom', 30_000, 'out of the bedroom');
  if (s.scene === 'Entry' && opts.grab !== false) await playEntry(page);
}

/** The entry hall's clue given for `words[nth]`, and her turn. */
export const entryClue = (page: Page, nth = 0): Promise<WWState> =>
  until(page, (st) => st.scene === 'Entry' && st.room?.round === 'entry:find' && !st.room.locked && st.room.grab?.word === st.room.grab?.words[nth], 90_000, `warm-up clue ${nth + 1} given`);

/** The warm-up's second thing (item 207), once the first is picked: its clue, then its picture. Returns its word. */
export async function grabSecond(page: Page): Promise<string> {
  const { word } = (await entryClue(page, 1)).room!.grab!;
  await choose(page, `grab_${word}`);
  return word;
}

/**
 * The entry hall's warm-up (item 033): wait for the clue, pick `wrong` wrong
 * pictures first (each waits for the clue again), then the right one, then the second
 * thing's, then out of the front door. Returns the two grabbed words.
 */
export async function playEntry(page: Page, wrong = 0): Promise<string[]> {
  const ask = await entryClue(page);
  const g = ask.room!.grab!;
  for (let i = 0; i < wrong; i++) {
    const others = g.objects.filter((w) => !g.words.includes(w));
    const other = others[i % others.length]!;
    // Counted from here: the checker's slow child misses too, ahead of an answer.
    const before = (await state(page)).room?.grab?.misses ?? 0;
    await choose(page, `grab_${other}`);
    await until(page, (st) => (st.room?.grab?.misses ?? 0) > before, 30_000, `miss ${i + 1}`);
    await until(page, (st) => st.room?.round === 'entry:find' && !st.room.locked, 90_000, `clue again after miss ${i + 1}`);
  }
  await choose(page, `grab_${g.word}`);
  await grabSecond(page);
  await until(page, (st) => st.scene === 'Entry' && st.room?.round === 'entry:door' && !st.room.locked, 60_000, 'front door open');
  await choose(page, 'door');
  await until(page, (st) => st.scene !== 'Entry', 30_000, 'out of the entry hall');
  return g.words;
}

/** In the hub: wait for a spot (a door, the circle) to be offered, then go to it (`choose`) and press green. */
export async function hubGo(page: Page, id: string): Promise<void> {
  await until(page, (s) => s.scene === 'Hub', 30_000, 'hub');
  // Green may land as a re-prompt locks the room, or she may drift off the door (choose): again, as a child would.
  const retries = id.startsWith('door') ? 2 : 0;
  for (let k = 0; ; k++) {
    await choose(page, id);
    const last = k >= retries;
    const taken = await until(page, (s) => s.scene !== 'Hub' || !s.room?.spots.some((sp) => sp.id === id) || s.room?.round?.endsWith(':leaving') === true, last ? 30_000 : 8_000, `${id} taken`).catch((e) => (last ? Promise.reject(e) : null));
    if (taken) {
      await until(page, (s) => s.scene !== 'Hub' || !s.room?.spots.some((sp) => sp.id === id), 30_000, `${id} taken`);
      return;
    }
  }
}

/**
 * Seed localStorage progress before the page's scripts run (call before `boot`). The blob carries
 * the store's own `STORE_VERSION`, so a version bump cannot quietly start a seeded test empty.
 * Fields outside `ProgressData` are let through for an old blob's (ending.spec's `ending`).
 */
export async function seedProgress(page: Page, data: Partial<ProgressData> & Record<string, unknown>): Promise<void> {
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem(key, JSON.stringify(d));
  }, { d: { version: STORE_VERSION, ...data }, key: STORE_KEY });
}

/** The progress store's raw localStorage blob (`STORE_KEY`), or null: compare two to show nothing was saved. */
export function storedBlob(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), STORE_KEY);
}

/** The words of `words` that go to her bag once read: all but MOM and DAD (`NO_BAG_COPY`, hunt 10, M45). */
export const bagged = (words: string[]): string[] => words.filter((w) => !NO_BAG_COPY.has(w));

/** The fetch frames (`use: 'fetch'` in content/phonics/sentences.ts). */
const FETCH_FRAMES = FRAMES.filter((f) => f.use === 'fetch').map((f) => f.id);

/**
 * Seed every fetch frame solid (six right of six), so from `difficulty=2` the
 * sentence room skips its listening pass; `extra` adds store fields (a bag).
 * Call before `boot`.
 */
export async function seedSolidFrames(page: Page, extra: Record<string, unknown> = {}): Promise<void> {
  const stat = { seen: 6, right: 6, wrong: 0, recent: [true, true, true, true, true, true], last: Date.now() };
  await seedProgress(page, { sounds: {}, words: {}, spelling: {}, frames: Object.fromEntries(FETCH_FRAMES.map((f) => [f, stat])), episodes: 0, ...extra });
}

/** The parts of an episode `playEpisode` times. */
type EpisodePart = 'bedroom' | 'entry' | 'hub1' | 'door_a' | 'door_b' | 'battle1' | 'hub2' | 'battle2' | 'victory';

/**
 * The clock speed whole episodes play their battles at (item 081): a fight's checks
 * are counts and simulation time, which hold at a faster clock than her walking does.
 * `WW_BATTLE_SPEED` sets it; a run that sets only `WW_SPEED` gets that for battles too.
 */
export const BATTLE_SPEED = Number(process.env.WW_BATTLE_SPEED ?? (process.env.WW_SPEED ? SPEED : 10));

/**
 * From the bedroom to the victory screen. Returns the victory state, the keys read and fetched,
 * the warm-up's two words (fetched, not read), and the real seconds each part took. The battles
 * run at `BATTLE_SPEED`, the rest at the speed the page booted with (`setSpeed` as each part starts).
 */
export async function playEpisode(page: Page): Promise<{ end: WWState; keys: string[]; grab: string[]; times: Partial<Record<EpisodePart, number>> }> {
  const booted = await page.evaluate(() => (window as unknown as { __wwSpeed: number }).__wwSpeed);
  const plan: Partial<Record<EpisodePart, number>> = { battle1: BATTLE_SPEED, hub2: booted, battle2: BATTLE_SPEED, victory: booted };
  const times: Partial<Record<EpisodePart, number>> = {};
  let current: { part: EpisodePart; at: number } | null = null;
  let speed = booted;
  const part = async (p: EpisodePart) => {
    if (current) times[current.part] = Math.round((Date.now() - current.at) / 100) / 10;
    current = { part: p, at: Date.now() };
    const k = plan[p];
    if (k !== undefined && k !== speed) {
      await setSpeed(page, k);
      speed = k;
    }
  };
  await part('bedroom');
  await until(page, (s) => s.scene === 'Bedroom', 30_000, 'bedroom');
  await leaveBedroom(page, { grab: false });
  // The entry hall's warm-up: its words are her first battle items.
  await part('entry');
  const grab = await playEntry(page);
  const keys: string[] = [];
  await part('hub1');

  // Hub part 1: the helper's scene and its gift word in the circle, then both side rooms, then out the front door.
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:circle', 90_000, 'circle offered');
  await hubGo(page, 'circle');
  for (const door of ['door_a', 'door_b'] as const) {
    await part(door);
    await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:doors', 90_000, `${door} offered`);
    await hubGo(page, door);
    keys.push(...(await playRoom(page)));
  }
  const front1 = await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:front', 90_000, 'front door open');
  // MOM and DAD are read but never bagged (hunt 10, M45): a drawn bridge can cross DAD (hunt 12, `drawn.spec`'s seed 19).
  expect(front1.episode.fetched).toEqual(bagged([...grab, ...keys]));
  await hubGo(page, 'door_front');

  // Battle 1: the fetched things are used, the ultimate still wins.
  await part('battle1');
  const b1 = await until(page, (s) => s.scene === 'Battle', 30_000, 'battle 1');
  expect(b1.battle?.part).toBe(1);
  const answered = { picks: 0 };
  const afterB1 = await playBattle(page, 1, false, answered);
  expect(afterB1.battle?.ultimates).toBe(1);
  // Three choices a part, except a story fight's: one per pad beat of its script
  // (a drawn Evil Smaug plays his half the time since item 126; seed 1 does).
  expect(afterB1.battle?.movePicks).toBe(afterB1.battle?.stage.story ? answered.picks : CHOICES_PER_PART);
  expect(afterB1.battle?.itemsUsed).toBeGreaterThan(0);
  // The ultimate floors them, then the retreat stands them back up to run off:
  // the part ends on a retreat, never on a floored team.
  expect(afterB1.battle?.heroes.every((h) => h.status !== 'floored')).toBe(true);
  expectFightLength(afterB1);

  // Hub part 2: the secret door, the attic's counter sentence, out again.
  await part('hub2');
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:2:secret', 90_000, 'secret door');
  await hubGo(page, 'door_counter');
  const counterKeys = await playSentenceRoom(page);
  const ready = await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:2:front', 90_000, 'front door again');
  expect(ready.episode.made.item).toBe(true);
  await hubGo(page, 'door_front');

  await part('battle2');
  await until(page, (s) => s.scene === 'Battle', 30_000, 'battle 2');
  await playBattle(page, 2);
  const end = await until(page, (s) => s.scene === 'Victory', 30_000, 'victory');
  // Part 2's shape, as part 1's above: the villain's ultimate countered, every choice answered.
  expect(end.battle?.ultimates).toBe(1);
  if (!end.battle?.stage.story) expect(end.battle?.movePicks).toBe(CHOICES_PER_PART);
  expectFightLength(end);
  // The victory's own pacing (its recap, its green) runs at the room speed, until the caller is done.
  await part('victory');
  return { end, keys: [...keys, ...counterKeys], grab, times };
}

/**
 * A battle part takes about as long as the brawl's (34 to 38 s of simulation
 * time since item 207), whatever the fight style (item 031). Read from the state after the
 * part, where the battle's last numbers stay. Not a story fight: its length is
 * its script's (part 1 ran about 215 s at item 132; tests/storyFight.spec.ts
 * plays it), so there is no bound to hold it to (Matt's default, item 132).
 */
export function expectFightLength(after: WWState): void {
  if (after.battle?.stage.story) return;
  // A battle part runs at least 25 s of simulation time (34 to 38 measured, item 207); a broken fight ends far sooner.
  expect(after.battle?.t ?? 0).toBeGreaterThan(25);
  expect(after.battle?.t ?? 0).toBeLessThan(120);
}

export function expectNoErrors(errors: string[]): void {
  expect(errors).toEqual([]);
}
