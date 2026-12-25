/** The bug-hunt checker's driver: one whole episode, played as its scenario says, with the probes at each point. */

import type { Page } from '@playwright/test';

import { choose, hubGo, leaveBedroom, pastRecap, playBattle, playEntry, playRoom, playSentenceRoom, press, state, until, type RoomPlay, type WWState } from '../harness';
import { dadLockProbe, mashHold } from './probes';
import type { Recorder } from './recorder';
import type { Point, Scenario } from './scenarios';

/** How long an idle scenario stands still at each choice (real ms; 5x that in game time). */
const IDLE_MS = 9000;

/** How a scenario plays a room (`playRoom`): wrong first when asked, a beat after a wrong object, standing still at the key word when idle. */
const roomPlay = (sc: Scenario, idle = Boolean(sc.idle)): RoomPlay => ({ wrongFirst: Boolean(sc.wrong), wrongPauseMs: 400, idleMs: idle ? IDLE_MS : 0 });

/** A sentence room at her turn: the find (its read runs by itself, item 216). */
const herTurn = (s: WWState): boolean => s.scene === 'SentenceRoom' && !s.room?.locked && s.room?.sentence?.pass === 'find';

/** An idle child: wait for the choice to be up, then stand still. */
async function standStill(page: Page, sc: Scenario, ready: (s: WWState) => boolean, what: string): Promise<void> {
  if (!sc.idle) return;
  await until(page, ready, 90_000, what);
  await page.waitForTimeout(IDLE_MS);
}

/** Whether the episode stops at every point for a probe (items 080, 089). */
const probing = (sc: Scenario) => Boolean(sc.lockAll || sc.parentAll || sc.reloadAt || sc.debugAt || sc.eraseAt);

/**
 * Hunt 13: choice mode's two picks (item 174), as `sc.choice` says: yellow once on the ally cards, the ally,
 * with `back` red from the villain cards and the ally again, then the villain; on to the bedroom. The
 * `pick-*` issues: a card list with her ally among the villains, a name never said as she reached its card,
 * an episode not exactly her two, her picks in her rotations.
 */
async function playPicks(page: Page, sc: Scenario, rec: Recorder, at: (p: Point) => Promise<void>): Promise<void> {
  const c = sc.choice!;
  const pick = (what: 'ally' | 'villain') =>
    until(page, (s) => s.scene === 'Pick' && s.episode.choice && s.step.kind === 'pick' && (s.step as { what?: string }).what === what && !s.room?.locked, 30_000, `the ${what} pick`);
  const bug = (kind: string, detail: string) => rec.add([{ kind, severity: 'bug', scene: 'Pick', detail, key: `${kind}:${detail}` }], rec.lastShot);
  let s = await pick('ally');
  await at('pick');
  s = await pick('ally');
  await press(page, 'yellow');
  await page.waitForTimeout(600);
  await choose(page, c.ally);
  if (c.back) {
    await pick('villain');
    await press(page, 'red');
    await pick('ally');
    await choose(page, c.ally);
  }
  s = await pick('villain');
  const ids = s.room!.spots.map((x) => x.id);
  if (ids.includes(c.ally)) bug('pick-self', `her ally ${c.ally} is among the villain cards`);
  await choose(page, c.villain);
  s = await until(page, (x) => x.scene !== 'Pick', 30_000, 'out of the picks');
  const said = s.voice.history;
  // A villain card says its evil name (`name_<id>_evil`).
  if (!said.includes(`name_${c.ally}`)) bug('pick-name-silent', `no name_${c.ally} as she reached its card`);
  if (!said.some((x) => x === `name_${c.villain}_evil` || x === `name_${c.villain}`)) bug('pick-name-silent', `no name_${c.villain}_evil as she reached its card`);
  if (!(s.episode.ally ?? '').startsWith(c.ally)) bug('pick-cast', `she picked ally ${c.ally}, the episode has ${s.episode.ally}`);
  if (s.episode.villain !== c.villain) bug('pick-cast', `she picked villain ${c.villain}, the episode has ${s.episode.villain}`);
  const recent = s.progress.recent as Record<string, string[] | undefined>;
  if ((recent.villain ?? []).includes(c.villain)) bug('pick-recent', `her picked villain ${c.villain} is in recent.villain`);
  if ((recent.ally ?? []).some((a) => a.startsWith(c.ally))) bug('pick-recent', `her picked ally ${c.ally} is in recent.ally`);
}

/** One episode from the title's green to the victory scene (to the recap with `endMash`, whose presses start there); `at` runs the item-080 probes at each point. */
export async function episode(page: Page, sc: Scenario, rec: Recorder, at: (p: Point) => Promise<void> = async () => undefined): Promise<void> {
  mashHold.title = true;
  await until(page, (s) => s.scene === 'Title', 90_000, 'title');
  await page.waitForTimeout(500);
  await at('title');
  if (sc.choice?.via === 'title') {
    await press(page, 'blue');
    await playPicks(page, sc, rec, at);
  } else await press(page, 'green');
  mashHold.title = false;
  await until(page, (s) => s.scene === 'Bedroom', 30_000, 'bedroom');
  if (sc.choice?.via === 'bedroom') {
    // Dad's 2 while the dad still talks (item 174: live until she leaves, under dad lock too).
    await page.waitForTimeout(1500);
    mashHold.title = true;
    await page.keyboard.press('Digit2');
    await playPicks(page, sc, rec, at);
    mashHold.title = false;
    await until(page, (s) => s.scene === 'Bedroom', 30_000, 'bedroom after the picks');
  }
  await standStill(page, sc, (s) => s.scene === 'Bedroom' && s.room?.round === 'bedroom:door' && !s.room.locked, 'bedroom door');
  await at('bedroom');
  await leaveBedroom(page, { grab: false });
  await standStill(page, sc, (s) => s.scene === 'Entry' && s.room?.round === 'entry:find' && !s.room.locked, 'warm-up clue');
  await at('entry');
  await playEntry(page, sc.wrong ? 2 : 0);
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:circle', 90_000, 'circle offered');
  await at('hub1');
  await hubGo(page, 'circle');
  for (const door of ['door_a', 'door_b']) {
    await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:doors', 90_000, `${door} offered`);
    await standStill(page, sc, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:doors' && !s.room.locked, 'doors open');
    await hubGo(page, door);
    if ((sc.dadLock && door === 'door_a') || probing(sc)) {
      const s = await until(page, (st) => st.scene === 'SentenceRoom' || st.scene === 'WordMachine' || st.scene === 'ChargeRoom' || st.scene === 'BridgeRoom' || st.scene === 'ShifterRoom' || st.scene === 'RhymeRoom', 30_000, 'side room');
      if (s.scene === 'SentenceRoom') await until(page, herTurn, 90_000, 'read pass');
      else await until(page, (st) => Boolean(st.room && !st.room.locked), 60_000, 'room listening');
      if (sc.dadLock && door === 'door_a') await dadLockProbe(page, rec);
      await at(door === 'door_a' ? 'room_a' : 'room_b');
    }
    await playRoom(page, roomPlay(sc));
  }
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:1:front', 90_000, 'front door');
  await hubGo(page, 'door_front');
  await until(page, (s) => s.scene === 'Battle', 60_000, 'battle 1');
  await page.waitForTimeout(1500);
  await at('battle1');
  await standStill(page, sc, (s) => Boolean(s.battle?.choice?.open), 'first move choice');
  if (probing(sc)) {
    await until(page, (s) => Boolean(s.battle?.choice?.open), 120_000, 'first move choice');
    await page.waitForTimeout(800);
    await at('choice1');
  }
  await playBattle(page, 1, Boolean(sc.wrong));
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:2:secret', 120_000, 'secret door');
  await at('hub2');
  await hubGo(page, 'door_counter');
  if (probing(sc)) {
    await until(page, herTurn, 90_000, 'attic read pass');
    await at('attic');
  }
  // The attic: wrong first when asked, but no standing still at its key word.
  await playSentenceRoom(page, roomPlay(sc, false));
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:2:front', 90_000, 'front door again');
  await hubGo(page, 'door_front');
  await until(page, (s) => s.scene === 'Battle', 60_000, 'battle 2');
  if (probing(sc)) {
    await until(page, (s) => Boolean(s.battle?.choice?.open), 120_000, 'battle 2 move choice');
    await page.waitForTimeout(800);
    await at('choice2');
  }
  await playBattle(page, 2, Boolean(sc.wrong));
  if (probing(sc)) {
    await until(page, (s) => s.scene === 'Victory', 120_000, 'the recap');
  }
  // The recap runs on into the victory scene by itself (item 214): the probes and the end masher take it as it starts.
  if (probing(sc) || sc.endMash) {
    await until(page, (s) => s.scene === 'Victory' && s.recap.length > 0, 180_000, 'the first card');
    await at('victory');
    if (sc.endMash && !probing(sc)) return;
    if ((await state(page)).scene === 'Victory') await page.keyboard.press('F2');
  } else {
    await until(page, (s) => s.scene === 'Ending' || s.recapDone, 180_000, 'the recap said');
    await rec.capture('victory_end');
    await pastRecap(page);
  }
  // Under the dad lock's probe the recap and the ending run on by themselves: already at THE END is no stall.
  const end = await until(page, (s) => (s.scene === 'Ending' && Boolean(s.ending?.id)) || s.scene === 'TheEnd', 60_000, 'the victory scene');
  if (end.ending) rec.endingId = end.ending.id;
  if (end.scene === 'TheEnd') return;
  await page.waitForTimeout(1500);
  if (probing(sc)) await at('ending');
  else await rec.capture('ending');
}
