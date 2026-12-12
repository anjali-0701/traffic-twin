/**
 * Small seeded PRNG (mulberry32). Using a seeded generator keeps simulation runs
 * reproducible, which is essential for deterministic tests and for comparing
 * scenarios against a baseline under identical conditions.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  const fn = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  fn.int = (max) => Math.floor(fn() * max);
  fn.pick = (arr) => arr[Math.floor(fn() * arr.length)];
  fn.range = (lo, hi) => lo + fn() * (hi - lo);
  fn.weighted = (items, weightFn) => {
    let total = 0;
    for (const it of items) total += weightFn(it);
    let r = fn() * total;
    for (const it of items) {
      r -= weightFn(it);
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  };
  return fn;
}
