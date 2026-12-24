/**
 * Item 207's probe (`idle.pw.ts`): how long she has nothing to do in a whole episode at real speed.
 * It serves a production build, as the suite does. `PERF_DIST=<dir>` serves another one, to compare two
 * versions; with `PERF_NOBUILD=1` that build is served as it stands, not made again from this checkout.
 */

import { previewCommand } from '../servers';
import { PORT, probeConfig } from './probeConfig';

export default probeConfig(
  'idle.pw.ts',
  { outputDir: '../../test-results/idle', timeout: 1_800_000 },
  process.env.PERF_NOBUILD ? previewCommand(PORT) : undefined,
);
