/**
 * Playwright config for the boot timings (item 065, `tests/perf/boot.pw.ts`
 * only, not the probes beside it: cast voice, battle calls, idle; the `.pw.ts` name keeps
 * it out of the suite). One worker, so nothing shares the machine with what is being timed.
 *
 * It times the production build, as the suite and the bug-hunt checker serve (item 133;
 * `tests/testBuild.ts`, skipped when nothing it is built from changed, into its own folder
 * so a test run or a sweep beside it keeps its own): a build is what Julia plays, and the
 * dev server's first boots timed its module transforms, not the game.
 * `PERF_DEV_SERVER=1` times the dev server instead (`tests/vite.nowatch.config.ts`);
 * `PERF_DIST=<dir>` builds into another folder (default `node_modules/.ww-perf-dist`).
 *
 *   npm run perf
 */

import { devServerCommand } from '../servers';
import { PORT, probeConfig } from './probeConfig';

export default probeConfig(
  'boot.pw.ts',
  { outputDir: '../../test-results/perf', workers: 1, fullyParallel: false },
  process.env.PERF_DEV_SERVER ? devServerCommand(PORT) : undefined,
);
