/**
 * Item 207's probe (`idle.pw.ts`): how long she has nothing to do in a whole episode at real speed.
 * It serves a production build, as the suite does. `PERF_DIST=<dir>` serves another one, to compare two
 * versions; with `PERF_NOBUILD=1` that build is served as it stands, not made again from this checkout.
 */

import { defineConfig } from '@playwright/test';

import { PERF_PORT } from '../../src/port';
import { gpuProjects } from '../gpu';
import { buildServerCommand } from '../servers';

const PORT = Number(process.env.PERF_PORT ?? process.env.CONDUCTOR_PORT ?? PERF_PORT);
const PREVIEW = `node node_modules/vite/bin/vite.js preview -c tests/vite.test.config.ts --port ${PORT}`;

export default defineConfig({
  testDir: '.',
  testMatch: 'idle.pw.ts',
  outputDir: '../../test-results/idle',
  workers: Number(process.env.PROBE_WORKERS ?? 3),
  retries: 0,
  fullyParallel: true,
  reporter: [['list']],
  timeout: 1_800_000,
  use: { baseURL: `http://localhost:${PORT}` },
  projects: gpuProjects(),
  webServer: {
    command: process.env.PERF_NOBUILD ? PREVIEW : buildServerCommand(PORT),
    cwd: '../..',
    env: { WW_TEST_DIST: process.env.PERF_DIST ?? 'node_modules/.ww-perf-dist' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
