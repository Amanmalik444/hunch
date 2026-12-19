/** Returns a uniformly distributed integer in `[0, upperExclusive)`; the server injects Web Crypto. */
export type Rng = (upperExclusive: number) => number;

export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`Index ${index} is out of range`);
  return item;
}

/** Fisher-Yates shuffle; returns a new array. */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = rng(index + 1);
    const current = at(result, index);
    result[index] = at(result, other);
    result[other] = current;
  }
  return result;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return at(items, rng(items.length));
}

export function sample<T>(rng: Rng, items: readonly T[], count: number): T[] {
  return shuffle(rng, items).slice(0, count);
}
