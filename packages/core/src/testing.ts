import type { Rng } from "./random.ts";

/** Deterministic mulberry32 generator for reproducible engine tests. Never use in production. */
export function seededRng(seed: number): Rng {
  let value = seed >>> 0;
  return (upperExclusive) => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), value | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * upperExclusive);
  };
}
