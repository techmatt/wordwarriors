/**
 * Item 115: Evil Elsa, Evil Ozymandias and Evil Moriarty joined the active villains. One
 * whole episode each by `?villain=<id>` (a drawn cast round it, so the ally, the dads and
 * the rooms vary by seed): the bad news names the villain, the house wears its mood, the
 * showdown is the villain's own style, the villain is beaten, and no line, art or scene is
 * missing on the way. Five carry the later good allies through both battles (items 202 and 208, tests/episodeVillains.ts).
 * Every ally × villain pair is `pairs.spec.ts` (`WW_PAIRS=+elsa`). @slow.
 */

import { test, expect } from '@playwright/test';

import { CHARACTER_BY_ID } from '../content/battle/roster';
import { ownFight } from '../src/rules/fights';
import { EPISODE_VILLAINS } from './episodeVillains';
import { SLOW, boot, collectErrors, expectNoErrors, playEpisode, press, shotIn, until } from './harness';

EPISODE_VILLAINS.forEach(([villain, ally], i) => {
  test(`Evil ${villain}${ally ? `, good ${ally} her ally` : ''}: a whole episode, the bad news to the victory, nothing missing`, SLOW, async ({ page }) => {
    test.setTimeout(600_000);
    const errors = collectErrors(page, { voice: true });
    await boot(page, `?villain=${villain}${ally ? `&ally=${ally}` : ''}&seed=${115 + i}&nojourney=1`);
    await until(page, (s) => s.scene === 'Title', 30_000, 'title');
    await page.waitForTimeout(300);
    await press(page, 'green');
    // The bad news is said before she can leave the bedroom (the bus keeps only recent lines).
    const door = await until(page, (s) => s.room?.round === 'bedroom:door', 180_000, 'the news, the quest, the door');
    expect(door.voice.history.some((id) => id.startsWith('wake_') && id.endsWith(`_bad_${villain}`)), 'the bad news names the villain').toBe(true);
    await shotIn('115')(page, `${villain}_bedroom`);
    const { end, keys } = await playEpisode(page);
    await shotIn('115')(page, `${villain}_victory`);
    expect(end.episode.villain).toBe(villain);
    expect(end.battle?.fight).toBe(ownFight(villain));
    if (ally) {
      expect(end.episode.ally).toBe(ally);
      expect(end.battle?.heroes.find((h) => h.id === ally)?.art).toBe(`char_${ally}_good`);
    }
    for (const k of keys) expect(end.episode.read).toContain(k);
    expect(end.battle?.villains[0]?.hp).toBe(0);
    if (villain === 'julia') {
      // Every costume she has, each with its own move, and back in the one she came in.
      const { worn, moves } = end.battle!.stage as { worn: string[]; moves: string[] };
      const { looks } = CHARACTER_BY_ID.julia!;
      expect([...new Set(worn)].sort()).toEqual(looks!.map((l) => l.id).sort());
      expect([...new Set(moves)].sort()).toEqual(looks!.map((l) => l.move.id).sort());
      expect(worn.at(-1)).toBe(end.episode.look);
    }
    // Reformed: his sorry ends the battle, his ending plays in the victory scene, after the recap.
    await page.keyboard.press('F2');
    const last = await until(page, (s) => s.scene === 'Ending' && (s.ending?.said.length ?? 0) >= 2, 60_000, 'the victory scene, his line said');
    expect(last.voice.history.filter((id) => id.startsWith(`reformed_${villain}_`)).length, 'the sorry and the ending').toBe(2);
    expectNoErrors(errors);
  });
});
