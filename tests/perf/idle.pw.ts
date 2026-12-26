/**
 * Item 207: how much of an episode she has nothing to do in. A whole episode per query at real speed with
 * real voice, played by a bot inside the page that walks to what is asked for and answers right, a child's
 * beat after it may (`THINK_MS`). Not a test: it prints a table and writes a JSON, it asserts nothing.
 *
 *   PROBE_SAVE=<a copy of her progress.json> PROBE_OUT=<file.json> \
 *     PROBE_QUERIES='?seed=1 ?seed=2' npx playwright test -c tests/perf/idle.config.ts
 *
 * Every moment is one of:
 * - `answer`: a reading or sound question is open to her (a picture, a tile, a pad).
 * - `say`: she says a sound along with the helper (Charge the Spell's runes, one by one).
 * - `do`: something of hers to do that is no question: a door or circle to walk to, the sentence's green,
 *   the bridge to slide over, a story fight's walk, the spell to cast, a wait on her green.
 * - `idle`: none of these. Lines are playing, or she can steer with nothing to steer for.
 *
 * It works on `window.__ww` alone, so the same bot plays an older build (`PERF_DIST`, `PERF_NOBUILD`).
 *
 * `PROBE_MENU=1` (item 225): the escape menu opened and closed about every 15 s, over whatever is on. It prints
 * `!!` for anything that moved under it, or a line that began again, was cut or was said twice after it. The
 * JSON's `said` has every line in order and how far into it the last look was (s), to compare with a run without.
 */

import { readFileSync, writeFileSync } from 'node:fs';

import { test, type Page } from '@playwright/test';

import { boot, collectErrors, seedProgress, state, type WW } from '../harness';
import { keepOn, open, still } from '../menu';

const QUERIES = (process.env.PROBE_QUERIES ?? '?seed=1').split(/\s+/).filter(Boolean);
const OUT = process.env.PROBE_OUT ?? '';
const SAVE = process.env.PROBE_SAVE ?? '';
const MENU = Boolean(process.env.PROBE_MENU);

interface Stretch {
  /** Seconds into the episode, and how long. */
  at: number;
  s: number;
  from: string;
  to: string;
  lines: string[];
}

interface Probe {
  done: boolean;
  t0: number;
  t1: number;
  ms: Record<string, number>;
  /** Milliseconds of each kind, by scene. */
  scenes: Record<string, Record<string, number>>;
  answers: string[];
  stretches: Stretch[];
  who: string;
  error: string;
  said: { id: string; at: number; scene: string }[];
}

/** The escape menu, now and then: all as it was under it and after it. What it was over, counted. */
async function menuNowAndThen(page: Page, over: Record<string, number>): Promise<void> {
  const seen = await state(page);
  if (!seen.scene || seen.scene === 'TheEnd') return;
  const wrong = (what: string) => console.log(`  !! ${seen.scene}: ${what}`);
  const was = await open(page);
  await page.waitForTimeout(300 + Math.random() * 2000);
  const then = await state(page);
  if (JSON.stringify(still(then)) !== JSON.stringify(still(was))) wrong(`moved under the menu: ${JSON.stringify(still(was))} | ${JSON.stringify(still(then))}`);
  const now = await keepOn(page);
  const { speaking, at } = was.voice;
  const what = `${was.scene}${speaking ? ', a line' : ''}${was.battle?.choice?.open || was.room?.spots.some((x) => x.correct === true) ? ', a question' : ''}`;
  over[what] = (over[what] ?? 0) + 1;
  if (!speaking) return;
  if (now.voice.speaking === speaking && (now.voice.at ?? 0) < (at ?? 0)) wrong(`${speaking} began again after the menu`);
  if (now.voice.history.slice(was.voice.history.length).includes(speaking)) wrong(`${speaking} said twice after the menu`);
}

/** The bot and its clock, run inside the page. */
function install(): void {
  const THINK_MS = 1500;
  const w = window as unknown as WW & { __probe: Probe };
  const p: Probe = { done: false, t0: 0, t1: 0, ms: {}, scenes: {}, answers: [], stretches: [], who: '', error: '', said: [] };
  w.__probe = p;
  const seen = new Set<string>();
  const lines: string[] = [];
  let last = performance.now();
  let idleFrom: { at: number; where: string; line: number } | null = null;
  let since = { key: '', at: 0 };
  let pressedAt = 0;
  let lastLine = '';
  const go = (from: { x: number; y: number }, to: { x: number; y: number }): boolean => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) {
      w.__ww.input.stick(0, 0);
      return true;
    }
    const k = d < 80 ? 0.4 : 1;
    w.__ww.input.stick((dx / d) * k, (dy / d) * k);
    return false;
  };
  const green = (now: number): void => {
    if (now - pressedAt < 700) return;
    pressedAt = now;
    w.__ww.input.press('green');
  };
  const tick = (): void => {
    const now = performance.now();
    const dt = now - last;
    last = now;
    const s = w.__ww.state();
    if (s.scene === 'Title') {
      green(now);
      return;
    }
    if (!s.scene || s.scene === 'Boot') return;
    if (!p.t0) {
      p.t0 = now;
      p.who = `${s.episode.hero}+${s.episode.ally ?? '-'} v ${s.episode.villain}, fight ${s.episode.fight}`;
    }
    const speaking = s.voice.speaking ?? '';
    // Nothing goes on under the escape menu, and none of its time is hers.
    if (s.menu) {
      since.at += dt;
      if (idleFrom) idleFrom.at += dt;
      p.t0 += dt;
      return;
    }
    const at = s.voice.at ?? 0;
    // The same line again is another one: it is less far in than it was.
    if (speaking && (speaking !== lastLine || at < p.said.at(-1)!.at)) {
      lines.push(speaking);
      p.said.push({ id: speaking, at, scene: s.scene });
    } else if (speaking) p.said.at(-1)!.at = at;
    lastLine = speaking;

    let kind = 'idle';
    /** What is to be done now: a fresh key starts the child's beat again. */
    let key = '';
    let act: (() => void) | null = null;
    const r = s.room;
    const b = s.battle;
    // Older builds only (this bot plays them too): a word that waited for her green, `throw` before item 211, gone since 214.
    const old = b as { herWord?: string | null; throw?: string[] | null } | null;
    const herWord = old?.herWord ?? old?.throw?.join('+');
    const walkAndPress = (me: { x: number; y: number }, to: { x: number; y: number }) => () => {
      if (go(me, to)) green(now);
    };
    if (s.scene === 'Battle' && b) {
      if (b.choice?.open && b.me) {
        const pad = b.choice.spots.find((x) => x.word === b.choice!.right);
        kind = 'answer';
        key = `${b.choice.kind ?? 'move'}:${b.part}:${b.movePicks}:${b.choice.right}`;
        if (pad) act = walkAndPress(b.me, pad);
      } else if (herWord) {
        // A charged word, or the counter's (item 207), to read and use: hers, but nobody judges it. The bag's are a choice, above.
        kind = 'do';
        key = `word:${b.part}:${herWord}`;
        const at = since.key === key ? since.at : now;
        if (now - at >= THINK_MS) act = () => green(now);
      } else if (b.story?.walk && b.me) {
        const at = b.story.walk;
        kind = 'do';
        key = `walk:${b.part}:${at.spot.id}`;
        act = at.kind === 'grab' ? walkAndPress(b.me, at.spot) : () => void go(b.me!, at.spot);
      }
    } else if (s.scene === 'Victory') {
      // Older builds only: a recap card that waited for her green (items 207 to 213), and the green after the recap.
      // Since item 214 it all runs by itself (`recapTurn` is gone from the state).
      const turn = (s as { recapTurn?: string | null }).recapTurn;
      if (turn || (s.recapDone && 'recapTurn' in s)) {
        kind = 'do';
        key = turn ? `recap:${turn}` : 'recap';
        const at = since.key === key ? since.at : now;
        if (!turn || now - at >= THINK_MS) act = () => green(now);
      }
    } else if (s.scene === 'TheEnd') {
      p.done = true;
    } else if (r && r.scene === s.scene) {
      const right = r.spots.find((x) => x.correct === true);
      const charge = r.charge as (typeof r.charge & { asking?: boolean }) | undefined;
      const phase = String(charge?.phase ?? '');
      if (charge && phase === 'cast') {
        kind = 'do';
        key = `cast:${charge.round}`;
        act = () => green(now);
      } else if (charge && phase === 'read') {
        kind = 'answer';
        key = `read:${charge.word}`;
        if (charge.asking) act = () => void w.__ww.dad('yes');
      } else if (charge && (phase === 'prompt' || phase === 'sayback')) {
        kind = 'say';
      } else if (r.locked) {
        // Nothing takes a press: idle.
      } else if (r.bridge?.phase === 'slide') {
        kind = 'do';
        w.__ww.input.stick(r.player.x < 950 ? 0.8 : 0, 0);
      } else if (r.bridge && String(r.bridge.phase) === 'say') {
        kind = 'answer';
        key = `say:${r.bridge.word}`;
        if ((r.bridge as { asking?: boolean }).asking) act = () => void w.__ww.dad('yes');
      } else if (r.sentence?.pass === 'read') {
        // Older builds only: her green began the read (item 216: it starts by itself, input locked).
        kind = 'do';
        key = `read:${r.round}`;
        act = () => green(now);
      } else if (right && /^door/.test(right.id)) {
        // The way on: no question.
        kind = 'do';
        key = `${s.scene}:${r.round}:${right.id}`;
        act = walkAndPress(r.player, { x: right.x, y: right.y + 12 });
      } else if (right && !(s.scene === 'Hub' && !r.spots.some((x) => x.id === 'circle_wrong')) && s.scene !== 'Bedroom') {
        // An older build's hub has one spot to walk to, no word to find: not a question.
        kind = 'answer';
        const sub = r.grab ? `${r.grab.word}` : r.shifter ? `${r.shifter.index}` : r.rhyme ? `${r.rhyme.index}` : r.machine ? `${r.machine.index}` : r.bridge ? `${r.bridge.index}` : '';
        key = `${s.scene}:${r.round}:${sub}`;
        act = walkAndPress(r.player, { x: right.x, y: right.y + 12 });
      } else {
        // A way on: a door, the circle. Toys and the like are play, not something to do.
        const way = r.spots.find((x) => x.id === 'circle') ?? r.spots.find((x) => /^door/.test(x.id));
        if (way) {
          kind = 'do';
          key = `${s.scene}:${r.round}:${way.id}`;
          act = walkAndPress(r.player, { x: way.x, y: way.y + 12 });
        } else if (s.scene === 'Bedroom' && /sleep/.test(r.round)) {
          kind = 'do';
          key = 'wake';
          act = () => green(now);
        }
      }
    }
    if (key && key !== since.key) since = { key, at: now };
    if (!act && kind !== 'do') w.__ww.input.stick(0, 0);
    if (act && now - since.at >= (kind === 'answer' ? THINK_MS : THINK_MS / 2)) act();
    if (kind === 'answer' && key && !seen.has(key)) {
      seen.add(key);
      p.answers.push(key);
    }
    p.ms[kind] = (p.ms[kind] ?? 0) + dt;
    const by = (p.scenes[s.scene] ??= {});
    by[kind] = (by[kind] ?? 0) + dt;
    const where = `${s.scene}${r && r.scene === s.scene ? ` ${r.round}` : ''}${s.scene === 'Battle' && b ? ` ${b.part} ${b.phase}` : ''}`;
    if (kind === 'idle' && !p.done) idleFrom ??= { at: now, where, line: lines.length };
    else if (idleFrom) {
      const secs = (now - idleFrom.at) / 1000;
      if (secs >= 4) p.stretches.push({ at: Math.round((idleFrom.at - p.t0) / 1000), s: Math.round(secs * 10) / 10, from: idleFrom.where, to: where, lines: lines.slice(idleFrom.line) });
      idleFrom = null;
    }
    if (p.done) {
      p.t1 = now;
      clearInterval(timer);
    }
  };
  const timer = setInterval(() => {
    try {
      tick();
    } catch (e) {
      p.error = String((e as Error).stack ?? e);
    }
  }, 60);
}

for (const query of QUERIES)
  test(`idle probe: ${query}`, async ({ page }) => {
    const errors = collectErrors(page);
    if (SAVE) await seedProgress(page, JSON.parse(readFileSync(SAVE, 'utf8')) as Record<string, unknown>);
    await boot(page, /games?=/.test(query) ? query : `${query}&games=all`, 1, { voice: 'real' });
    await page.evaluate(install);
    const read = () => page.evaluate(() => (window as unknown as { __probe: Probe }).__probe);
    const start = Date.now();
    let p = await read();
    const over: Record<string, number> = {};
    while (!p.done && Date.now() - start < 1_500_000) {
      await page.waitForTimeout(MENU ? 5_000 + Math.random() * 15_000 : 2000);
      if (MENU) await menuNowAndThen(page, over);
      p = await read();
    }
    if (MENU) console.log(`the menu, over: ${JSON.stringify(over)}`);
    const s = (ms = 0) => Math.round(ms / 100) / 10;
    const total = (p.done ? p.t1 : p.t0) - p.t0;
    const report = {
      query,
      who: p.who,
      finished: p.done,
      total: s(total),
      idle: s(p.ms.idle),
      do: s(p.ms.do),
      say: s(p.ms.say),
      answering: s(p.ms.answer),
      answers: p.answers.length,
      longest: Math.max(0, ...p.stretches.map((x) => x.s)),
      over15: p.stretches.filter((x) => x.s > 15).length,
      scenes: Object.fromEntries(Object.entries(p.scenes).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([a, ms]) => [a, s(ms)]))])),
      answered: p.answers,
      stretches: p.stretches,
      said: p.said,
      error: p.error,
      errors: errors.slice(0, 10),
    };
    if (OUT) writeFileSync(OUT.replace('.json', `_${query.replace(/[^a-z0-9]+/gi, '_')}.json`), JSON.stringify(report, null, 1));
    const { stretches, said: _l, answered: _a, scenes: _s, ...head } = report;
    console.log(`IDLE ${JSON.stringify(head)}`);
    for (const x of stretches.filter((y) => y.s > 10)) console.log(`  ${x.at}s +${x.s}s ${x.from} -> ${x.to}: ${x.lines.join(' ')}`);
  });
