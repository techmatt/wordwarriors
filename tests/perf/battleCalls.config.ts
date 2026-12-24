/**
 * Item 206's probe (`battleCalls.pw.ts`): power names said per battle at real speed. It serves a
 * production build, as the suite does (`PERF_DIST=<dir>` another one, to compare two versions).
 */

import { probeConfig } from './probeConfig';

export default probeConfig('battleCalls.pw.ts', { outputDir: '../../test-results/battleCalls' });
