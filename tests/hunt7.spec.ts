/**
 * Item 116, the seventh bug hunt (Hunt 7 in docs/qa-findings.md's git history), a test each:
 *
 * - her outfits for the new allies (items 111, 114) stand within 4% of her dress
 *   height, head to soles (hunt 7's "checked and clean"; slow lane).
 *
 * Charge the Spell back from the grown-ups page (fix 124) is tests/charge.spec.ts's.
 * The story fight's gold grab (fix 120) is tests/storyFight.spec.ts's.
 * The new villains are tests/villains.spec.ts's. Shots land in tests/screenshots/
 * (ignored).
 */

import { test, expect } from '@playwright/test';

import { BATTLE_SPEED, SLOW, boot, collectErrors, expectNoErrors, until } from './harness';
import { outfitFill } from '../src/rules/heights';

/** Her dress, then each wave 1-2 ally's outfit for her: by hand, so a new outfit in content/battle/outfits.ts needs its line here. */
const ALLY_OUTFITS = [
  ['ellie', 'char_julia_good'],
  ['seraphina', 'char_julia_keeper'],
  ['elsa', 'char_julia_snow'],
  ['anna', 'char_julia_snow'],
  ['jasmine', 'char_julia_explorer'],
  ['ozymandias', 'char_julia_astronaut'],
  ['moriarty', 'char_julia_puzzler'],
  ['rilla', 'char_julia_gorilla'],
] as const;

test('her new outfits stand her own height, head to soles, within 4% of her dress (items 111, 114)', SLOW, async ({ browser }) => {
  test.setTimeout(240_000);
  const tall: Record<string, number> = {};
  for (const [ally, art] of ALLY_OUTFITS) {
    const page = await (await browser.newContext()).newPage();
    const errors = collectErrors(page);
    await boot(page, `?scene=battle&part=1&battle=short&nojourney=1&villain=tiamat&fight=brawl&ally=${ally}`, BATTLE_SPEED);
    const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 60_000, 'the move choice');
    const drawn = s.battle!.heroes.find((f) => f.art === art)?.drawn ?? 0;
    expect(drawn, `${ally}: ${art}`).toBeGreaterThan(0);
    tall[ally] = drawn * outfitFill(art)!;
    await page.screenshot({ path: `tests/screenshots/116_outfit_${ally}.png` });
    expectNoErrors(errors);
    await page.context().close();
  }
  console.log(Object.entries(tall).map(([a, t]) => `${a} ${t.toFixed(1)}`).join(', '));
  for (const [ally] of ALLY_OUTFITS) expect(Math.abs(tall[ally]! / tall.ellie! - 1), ally).toBeLessThan(0.04);
});
