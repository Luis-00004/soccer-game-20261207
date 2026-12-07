// A tiny seeded random stream (mulberry32) so the match is deterministic: the same seed
// always plays the same game, which is what makes the screenshots reproducible and the
// simulation testable. Nothing in the game uses Math.random.

/** A mulberry32 generator from an integer seed. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max]. */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of an array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
