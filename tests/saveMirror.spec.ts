/**
 * The save file's page side (src/state/mirror.ts) against a real dev server, on a save folder of the test's own.
 * The rules without a browser: tests/unit/saveFile.test.ts.
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { test, expect } from '@playwright/test';
import { createServer } from 'vite';

import { until } from './harness';

// Hunt 14: boot gave up on the save file after 1.5 s, and this empty browser's first save wrote over 74 episodes.
test('a browser that booted without hearing the save file never writes over newer progress: it switches to it', async ({ page }, info) => {
  const dir = info.outputPath('progress');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'progress.json');
  writeFileSync(file, JSON.stringify({ version: 1, savedAt: Date.now() - 60_000, episodes: 74, words: {} }));
  // Read as the server's config resolves; this worker's own, and never her folder.
  process.env.WW_DATA_DIR = dir;
  process.env.WW_PROGRESS_MIRROR = '1';
  const server = await createServer({ server: { port: 57700, strictPort: false }, logLevel: 'silent' });
  delete process.env.WW_DATA_DIR;
  delete process.env.WW_PROGRESS_MIRROR;
  try {
    await server.listen();
    // The first ask, boot's, is never answered.
    let asked = 0;
    await page.route('**/__ww/progress', (r) => (r.request().method() === 'GET' && !asked++ ? undefined : r.continue()));
    await page.goto(`${server.resolvedUrls!.local[0]}?seed=3`);
    await page.waitForFunction(() => Boolean((window as unknown as { __ww?: object }).__ww), null, { timeout: 30_000 });
    await until(page, (s) => s.scene === 'Title', 60_000, 'the title');
    await page.evaluate(async (at) => {
      const m = (await import(at)) as { progress: { record(kind: string, id: string, ok: boolean, wrong: number): void } };
      m.progress.record('words', 'cat', true, 0);
    }, '/src/state/progress.ts');
    await until(page, (s) => s.progress.episodes === 74, 10_000, 'the file taken');
    expect(asked).toBeGreaterThan(1);
    expect((JSON.parse(readFileSync(file, 'utf8')) as { episodes: number }).episodes).toBe(74);
    await expect.poll(() => readdirSync(dir).some((f) => f.startsWith('aside-'))).toBe(true);
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await server.close();
  }
});
