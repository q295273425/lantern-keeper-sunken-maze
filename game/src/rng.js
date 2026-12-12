// rng.js — a tiny seeded random source so every maze is reproducible from its seed.

export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    int(limit) { return Math.floor(next() * limit); },
    range(lo, hi) { return lo + next() * (hi - lo); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export function seedForLevel(level, runSeed) {
  return (runSeed ^ Math.imul(level, 0x85ebca6b)) >>> 0;
}
