/**
 * Item 206's probe: battles at real speed with real voice, counting the power names said and
 * looking for any line said over a reading moment. Not a test: it reports, it asserts nothing.
 *
 *   npx playwright test -c tests/perf/battleCalls.config.ts
 *
 * `PROBE_BATTLES`, space separated `<ally>:<villain>`; each plays parts 1 and 2. A line per
 * battle part goes to the console as `CALLS {...}`: names by side, sounds, the shortest breath
 * after a call, calls begun while a choice was open, the part's length.
 */

import { test } from '@playwright/test';

import { boot, driver, playBattle, state, until } from '../harness';

const BATTLES = (process.env.PROBE_BATTLES ?? 'ellie:tiamat scar:kronos jasmine:rilla rilla:anna').split(/\s+/).filter(Boolean);
const SEED = Number(process.env.PROBE_SEED ?? 1);

interface Said {
  id: string;
  at: number;
  end: number;
  choice: boolean;
}

/** A line that says a power's name: a move, an ultimate or super, a combo, a fetched thing (`word_`). */
const isName = (id: string) => /^(move|ult|combo|super)_/.test(id) || (/^word_/.test(id));

driver.walk = false;

for (const [i, pair] of BATTLES.entries())
  for (const part of [1, 2])
    test(`battle calls: ${pair} part ${part}`, async ({ page }) => {
      const [ally, villain] = pair.split(':');
      await boot(page, `?scene=battle&part=${part}&ally=${ally}&villain=${villain}&nojourney=1&seed=${SEED + i}`, 1, { voice: 'real' });
      await page.evaluate(() => {
        const w = window as unknown as { __said: Said[]; __cries: number; __ww: { state(): { voice: { speaking: string | null; history: string[] }; battle: { choice: { open: boolean } | null; cries?: number } | null } } };
        interface Said { id: string; at: number; end: number; choice: boolean }
        w.__said = [];
        w.__cries = 0;
        let last: string | null = null;
        let n = 0;
        let begun = false;
        setInterval(() => {
          const s = w.__ww.state();
          w.__cries = Math.max(w.__cries, s.battle?.cries ?? 0);
          const id = s.voice.speaking;
          // Still open a poll later: the right answer closes a choice in the frame its super's name begins.
          const cur = w.__said.at(-1);
          if (cur && !cur.end && id === cur.id && performance.now() - cur.at > 25 && s.battle?.choice?.open) cur.choice = true;
          const at = performance.now();
          // A line is on `speaking` from its claim and enters `history` as it begins: one saying, not two.
          if (id === last && (s.voice.history.length === n || (n + 1 === s.voice.history.length && w.__said.at(-1)?.end === 0 && !begun))) {
            if (s.voice.history.length !== n) begun = true;
            n = s.voice.history.length;
            return;
          }
          if (last !== null && w.__said.length) w.__said[w.__said.length - 1]!.end = at;
          if (id) w.__said.push({ id, at, end: 0, choice: false });
          begun = s.voice.history.length > n && s.voice.history.at(-1) === id;
          last = id;
          n = s.voice.history.length;
        }, 30);
      });
      await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 90_000, 'the battle');
      const from = Date.now();
      await playBattle(page, part);
      const seconds = Math.round((Date.now() - from) / 1000);
      const said = await page.evaluate(() => (window as unknown as { __said: Said[] }).__said);
      const cries = await page.evaluate(() => (window as unknown as { __cries: number }).__cries);
      const s = await state(page);
      const names = said.filter((x) => isName(x.id));
      const evil = (id: string) => /_evil(_|$)/.test(id);
      const hero = s.episode.hero;
      const gaps = said.slice(1).map((x, k) => ({ gap: Math.round(x.at - said[k]!.end), id: x.id, after: said[k]!.id }));
      const callGaps = gaps.filter((g) => isName(g.id) && isName(g.after)).map((g) => g.gap);
      const talk = said.reduce((t, x) => t + Math.max(0, x.end - x.at), 0) / 1000;
      console.log(
        `CALLS ${JSON.stringify({
          pair, part, seconds, fight: Math.round(s.battle?.t ?? 0),
          names: names.length,
          hers: names.filter((x) => !evil(x.id) && x.id.includes(`_${hero}`)).length,
          team: names.filter((x) => !evil(x.id) && !x.id.includes(`_${hero}`)).length,
          villain: names.filter((x) => evil(x.id)).length,
          inChoice: names.filter((x) => x.choice).map((x) => x.id),
          leastBreath: callGaps.length ? Math.min(...callGaps) : null,
          talk: Math.round(talk),
          ids: names.map((x) => x.id),
          cries,
        })}`,
      );
    });
