/** The bug-hunt checker's checks across a run's episodes: what each drew, against the ones before it. */

import { NARRATOR_LINES, lineVariantKeys } from '../../content/voice/script';
import { SHIFTER } from '../../src/config';
import type { Issue } from './checks';

/**
 * Each narrator key with variants (item 087) and its variant keys, for `variantIssues`. Not the Shape-Shifter's
 * fix-it praise (hunt 12): M46 skips "You made it match!" before another fix-it link, so "You got the right letter!"
 * twice running is the rule, and every Shifter scenario flagged it.
 */
export const VARIANT_BASES = Object.fromEntries(NARRATOR_LINES.map((t) => t.key).filter((k) => !/_\d+$/.test(k) && k !== 'shifter_fixed').map((k) => [k, lineVariantKeys(k)] as const).filter(([, v]) => v.length > 1));

/** What an episode drew, for the variety check across episodes (item 069). */
export interface Drawn {
  ally: string | null;
  villain: string;
  fight: string;
  ending: string;
  games: string[];
  rooms: string[];
  words: string[];
}

/**
 * The Shape-Shifter's chains across a run (hunt 8; M36, item 119): `kept[i]` is the
 * store's `recent.chains` after episode i. An episode's new chain sharing a link
 * with the six kept before it, or the same as any kept, is `chain-repeat` (a look:
 * the rule gives way where the pool allows nothing else).
 */
export function chainIssues(kept: string[][]): Issue[] {
  const out: Issue[] = [];
  const links = (c: string) => { const w = c.split(' '); return w.slice(1).map((x, i) => [w[i]!, x].sort().join('-')); };
  kept.forEach((now, i) => {
    const before = i ? kept[i - 1]! : [];
    if (now.join('|') === before.join('|')) return;
    const c = now.at(-1)!;
    const near = new Set(before.slice(-SHIFTER.recentChains).flatMap(links));
    const shared = links(c).filter((l) => near.has(l));
    if (before.includes(c)) out.push({ kind: 'chain-repeat', severity: 'look', scene: 'ShifterRoom', detail: `episode ${i + 1}'s chain ${c} is one the store kept`, key: `chain-repeat:${i}` });
    else if (shared.length) out.push({ kind: 'chain-repeat', severity: 'look', scene: 'ShifterRoom', detail: `episode ${i + 1}'s chain ${c} shares ${shared.join(', ')} with the last ${SHIFTER.recentChains}`, key: `chain-repeat:${i}` });
  });
  return out;
}

/**
 * Rotations across episodes (item 067, `src/rules/recent.ts`) in a real draw:
 * the villain, the victory scene and the house's rooms never the same as the
 * episode before; a key word read again within the run. Only for a scenario
 * whose URL forces none of them.
 */
export function varietyIssues(eps: Drawn[]): Issue[] {
  const out: Issue[] = [];
  const add = (kind: string, severity: Issue['severity'], detail: string) => out.push({ kind, severity, scene: 'Victory', detail, key: `${kind}:${detail}` });
  for (let i = 1; i < eps.length; i++) {
    const [a, b] = [eps[i - 1]!, eps[i]!];
    const at = `episodes ${i} and ${i + 1}`;
    if (a.villain === b.villain) add('repeat', 'bug', `villain ${b.villain} in ${at}`);
    if (a.ending && a.ending === b.ending) add('repeat', 'bug', `victory scene ${b.ending} in ${at}`);
    if (a.ally && a.ally === b.ally) add('repeat', 'look', `ally ${b.ally} in ${at}`);
    if (a.rooms.join() === b.rooms.join()) add('repeat', 'look', `side rooms ${b.rooms.join(', ')} in ${at}`);
    const again = b.words.filter((w) => eps.slice(0, i).some((e) => e.words.includes(w)));
    if (again.length) add('repeat-word', 'look', `${again.join(', ')} read again in episode ${i + 1}`);
  }
  // Item 126 (SHIFTER_ROOM): the Shape-Shifter behind door b about half the time, seldom three running either way.
  for (let i = 2; i < eps.length; i++) {
    const had = eps.slice(i - 2, i + 1).map((e) => e.games.includes('shifter'));
    if (had.every((h) => h === had[0])) add('door-b-streak', 'look', `the Shape-Shifter ${had[0] ? 'in' : 'missing from'} episodes ${i - 1} to ${i + 1}`);
  }
  return out;
}
