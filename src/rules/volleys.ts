/**
 * The battle's run of fetched things: a room's words fly out of the bag as one volley (item 207; the entry
 * hall's two are a room's), so her next PICK A MOVE! comes soon; a word from no room is its own beat.
 * Pure: no Phaser, unit-tested (tests/unit/volleys.test.ts).
 */

/**
 * `fetched` (in order) as the battle's beats: each a list of words fired
 * together. `rooms`: each room's fetched words.
 */
export function fetchBeats(fetched: readonly string[], rooms: readonly (readonly string[])[]): string[][] {
  const out: string[][] = [];
  for (const w of fetched) {
    const got = fetched.filter((x) => rooms.find((r) => r.includes(w))?.includes(x));
    if (!got.length) out.push([w]);
    else if (w === got[0]) out.push(got);
  }
  return out;
}
