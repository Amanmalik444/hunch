import type { Rng } from "@mwp/core";

const RANGE = 2 ** 32;

/** Unbiased Web Crypto integers in `[0, upperExclusive)` via rejection sampling. */
export const cryptoRng: Rng = (upperExclusive) => {
  if (!Number.isInteger(upperExclusive) || upperExclusive < 1 || upperExclusive > RANGE) {
    throw new RangeError(`Invalid random range: ${upperExclusive}`);
  }
  const limit = RANGE - (RANGE % upperExclusive);
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0] ?? RANGE;
    if (value < limit) return value % upperExclusive;
  }
};
