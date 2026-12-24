/**
 * What the perf configs beside this one share (boot timings, battle calls, idle): a production build
 * in its own folder, served on `PERF_PORT`, else 5196 (src/port.ts; never `CONDUCTOR_PORT`, the
 * suite's in a conductor item, item 153). `PERF_DIST=<dir>` builds and serves another folder.
 */

import { defineConfig, type PlaywrightTestConfig } from '@playwright/test';

import { PERF_PORT } from '../../src/port';
import { gpuProjects } from '../gpu';
import { buildServerCommand } from '../servers';

export const PORT = Number(process.env.PERF_PORT ?? PERF_PORT);

/** The config for `testMatch`, with `overrides` over the shared settings; `command` starts its server. */
export function probeConfig(testMatch: string, overrides: PlaywrightTestConfig, command = buildServerCommand(PORT)): PlaywrightTestConfig {
  return defineConfig({
    testDir: '.',
    testMatch,
    workers: Number(process.env.PROBE_WORKERS ?? 3),
    retries: 0,
    fullyParallel: true,
    reporter: [['list']],
    timeout: 600_000,
    use: { baseURL: `http://localhost:${PORT}` },
    projects: gpuProjects(),
    webServer: {
      command,
      cwd: '../..',
      env: { WW_TEST_DIST: process.env.PERF_DIST ?? 'node_modules/.ww-perf-dist' },
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    ...overrides,
  });
}
