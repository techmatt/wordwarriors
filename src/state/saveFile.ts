/**
 * The save file's rules (item 186), pure: which of two copies of the store wins at boot. The dev server
 * keeps the file (src/state/saveFileServer.ts); the page fetches it (src/state/mirror.ts).
 */

import type { ProgressData } from './ProgressStore';

/** Where the dev server answers for the save file. */
export const SAVE_URL = '/__ww/progress';
/** A PUT's header naming the file's stamp the page's copy builds on (`SaveFolder.write`'s `base`), lower case as Node reads it. */
export const BASE_HEADER = 'x-ww-base';
/** Local date as YYYY-MM-DD. */
export function day(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** How many of an item's latest tries a `Stat` keeps. */
export const RECENT = 6;

/**
 * Of a browser's storage keys, the replaced copies (`<prefix><ms>`) to drop so only the newest `keep` stay (item
 * 196: each ~35 KB, and the aside file beside the save file holds every one).
 */
export function staleReplaced(keys: readonly string[], prefix: string, keep: number): string[] {
  const ms = (k: string) => Number(k.slice(prefix.length)) || 0;
  return keys.filter((k) => k.startsWith(prefix)).sort((a, b) => ms(b) - ms(a)).slice(keep);
}

/** A blob's episodes and save time, or null when it is empty or not JSON. */
function facts(raw: string | null): { episodes: number; savedAt: number } | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<ProgressData>;
    return { episodes: d.episodes ?? 0, savedAt: d.savedAt ?? 0 };
  } catch {
    return null;
  }
}

/**
 * Which copy the game boots from: `file` (the save file replaces the browser's), `local` (the browser's
 * goes to the file) or `same` (nothing to do). An empty or unreadable copy loses. Two stamped copies: the
 * later write wins, so an erase on the grown-ups page sticks. Otherwise (a copy from before item 186 has
 * no stamp) the one with more episodes wins, and a tie keeps the browser's.
 */
export function chooseProgress(local: string | null, file: string | null): 'file' | 'local' | 'same' {
  const l = facts(local);
  const f = facts(file);
  if (!f) return l ? 'local' : 'same';
  if (!l) return 'file';
  if (local === file) return 'same';
  if (l.savedAt && f.savedAt) return f.savedAt > l.savedAt ? 'file' : f.savedAt < l.savedAt ? 'local' : 'same';
  if (f.episodes !== l.episodes) return f.episodes > l.episodes ? 'file' : 'local';
  return f.savedAt > l.savedAt ? 'file' : 'local';
}
