/** The keyboard: the browser's own keys are the game's, and Tab is yellow (hunt 11, item 142). */

import { test, expect } from '@playwright/test';

import { boot, until } from './harness';

// Hunt 11: before any scene's Controls exist (Boot, Wait), F1's help, F3's find bar and F7's caret browsing were
// the browser's; the game keeps those, the menu key and quick find (not its own dev keys, which Controls takes).
test("the browser's own keys are the game's from the first frame", async ({ page }) => {
  await boot(page, '?scene=house&nojourney=1');
  await until(page, (st) => st.scene === 'Hub' && Boolean(st.room?.player), 30_000, 'hub');
  const kept = await page.evaluate(() =>
    ['F1', 'F3', 'F7', 'F10', 'ContextMenu', '/', 'F5', 'F12'].map((key) => {
      const e = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });
      window.dispatchEvent(e);
      return [key, e.defaultPrevented];
    }),
  );
  expect(Object.fromEntries(kept)).toEqual({ F1: true, F3: true, F7: true, F10: true, ContextMenu: true, '/': true, F5: false, F12: false });
  // F9 (a dev key) is still the game's: Phaser drops a key event whose default is already prevented.
  await page.keyboard.press('F9');
  await until(page, (st) => st.scene === 'Parent', 10_000, 'F9 opens the grown-ups page');
});

// Hunt 11: Tab is the keyboard's yellow, but the page's own Tab guard (Boot and Wait, item 069) prevented its
// default in the capture phase, and Phaser drops a key event whose default is already prevented: Tab did nothing.
test('Tab is yellow: it sounds the word out again', async ({ page }) => {
  await boot(page, '?scene=room&slot=a&nojourney=1');
  const s = await until(page, (st) => st.scene === 'SentenceRoom' && st.room?.sentence?.pass === 'find' && !st.room.locked && !st.voice.busy && st.voice.history.some((id) => /_room_find/.test(id)), 60_000, 'the find line said');
  const n = s.voice.history.length;
  // Held a moment, as a finger does (an instant press can come and go between two frames).
  await page.keyboard.down('Tab');
  await page.waitForTimeout(120);
  await page.keyboard.up('Tab');
  const after = await until(page, (st) => st.voice.history.length > n, 2_500, 'a line after Tab');
  expect(after.voice.history[n]).toMatch(/^letter_.*_sound$/);
});
