/**
 * Hunt 11 (item 142, docs/qa-findings.md's git history): out of debug mode from the attic.
 * Its keyboard tests are tests/keys.spec.ts's. Its F9 test is tests/f9.spec.ts's (fix 145's guard read the camera's finished fade-in as the closing fade, so the
 * grown-ups page never opened from a fight); its move choice tests are tests/moveChoice.spec.ts's (item 202).
 */

import { test, expect } from '@playwright/test';

import { collectErrors, boot, expectNoErrors, press, state, until, walkTo } from './harness';

// Hunt 11: out of debug mode by the debug room's door from the attic, house part 2's whole arrival played again
// (what they need, the secret door popping in) with her back at the front door.
test("out of debug mode from the attic: back at the secret door, part 2's arrival not played again", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=counter&nojourney=1&qa=1');
  await until(page, (st) => st.scene === 'SentenceRoom' && Boolean(st.room?.player), 60_000, 'the attic');
  await page.keyboard.press('0');
  const s = await until(page, (st) => st.scene === 'Debug' && (st.room?.spots.length ?? 0) > 0, 30_000, 'debug room');
  const door = s.room!.spots.find((sp) => sp.id === 'debug:door')!;
  await walkTo(page, door.x, door.y + 12);
  await press(page, 'green');
  const hub = await until(page, (st) => st.scene === 'Hub' && Boolean(st.room?.spots.some((sp) => sp.id === 'door_counter')), 30_000, 'the hub');
  const said = hub.voice.history.length;
  await page.waitForTimeout(1500);
  const after = await state(page);
  expect(after.voice.history.slice(said).filter((id) => /_need_counter_|_secret_door/.test(id)), 'no arrival lines').toEqual([]);
  const p = after.room!.player;
  const d = after.room!.spots.find((sp) => sp.id === 'door_counter')!;
  expect(Math.hypot(p.x - d.x, p.y - d.y), 'at the secret door').toBeLessThan(220);
  expectNoErrors(errors);
});
