/**
 * The simulators' clock: a second a call, whatever the machine's speed. When a
 * word was last met orders the bags' refill and the grabs, so on the real clock
 * two words met in one millisecond could tie, and a seed did not always replay.
 *
 * Import it first: the store (src/state/progress.ts) keeps the `Date.now` it
 * finds when it loads, so replacing it in a script's body comes too late.
 */

let clock = 0;
Date.now = () => 1_900_000_000_000 + ++clock * 1000;
