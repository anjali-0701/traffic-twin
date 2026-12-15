/**
 * rng.js
 * -----------------------------------------------------------------------------
 * A tiny seeded pseudo-random number generator (mulberry32).
 *
 * Why not Math.random()? The simulation must be REPEATABLE so that a "before"
 * and "after" scenario start from identical conditions and can be compared
 * fairly. Seeding the RNG makes every run with the same seed identical.
 */

/** Create a deterministic RNG from an integer seed. */
export function createRng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    /** float in [0, 1) */
    next,
    /** float in [min, max) */
    range: (min, max) => min + next() * (max - min),
    /** integer in [min, max] inclusive */
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    /** pick a random element of an array */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /**
     * Pick an index using weights. `weights` is an array of numbers.
     * Returns the chosen index.
     */
    weighted: (weights) => {
      const total = weights.reduce((s, w) => s + w, 0);
      let r = next() * total;
      for (let i = 0; i < weights.length; i += 1) {
        r -= weights[i];
        if (r <= 0) return i;
      }
      return weights.length - 1;
    },
  };
}
