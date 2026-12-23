/**
 * Item 206's probe (`battleCalls.pw.ts`): power names said per battle at real speed. It serves a
 * production build, as the suite does (`PERF_DIST=<dir>` another one, to compare two versions).
 */

import { defineConfig } from '@playwright/test';

import { PERF_PORT } from '../../src/port';
import { gpuProjects } from '../gpu';
import { buildServerCommand } from '../servers';

const PORT = Number(process.env.PERF_PORT ?? process.env.CONDUCTOR_PORT ?? PERF_PORT);

export default defineConfig({
  testDir: '.',
  testMatch: 'battleCalls.pw.ts',
  outputDir: '../../test-results/battleCalls',
  workers: Number(process.env.PROBE_WORKERS ?? 3),
  retries: 0,
  fullyParallel: true,
  reporter: [['list']],
  timeout: 600_000,
  use: { baseURL: `http://localhost:${PORT}` },
  projects: gpuProjects(),
  webServer: {
    command: buildServerCommand(PORT),
    cwd: '../..',
    env: { WW_TEST_DIST: process.env.PERF_DIST ?? 'node_modules/.ww-perf-dist' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
