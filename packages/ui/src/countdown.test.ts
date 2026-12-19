import { describe, expect, it } from "vitest";
import { remainingMs } from "./countdown.tsx";

describe("server deadline", () => {
  it("accounts for the client clock being behind or ahead", () => {
    expect(remainingMs(10_000, 300, 8_000)).toBe(1_700);
    expect(remainingMs(10_000, -300, 8_000)).toBe(2_300);
  });

  it("never goes negative at or after the deadline", () => {
    expect(remainingMs(10_000, 300, 9_700)).toBe(0);
    expect(remainingMs(10_000, 300, 42_000)).toBe(0);
  });
});
