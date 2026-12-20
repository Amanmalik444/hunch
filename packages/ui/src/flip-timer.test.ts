import { describe, expect, it } from "vitest";
import { FINAL_HEARTBEAT_MS, inFinalHeartbeatWindow, timerCopy } from "./flip-timer.tsx";

describe("SyncedFlipTimer copy", () => {
  it("names each server-authoritative phase clearly", () => {
    expect(timerCopy("peek", false)).toBe("private role peek");
    expect(timerCopy("guess", false)).toBe("to guess the word");
    expect(timerCopy("flip", false)).toBe("timer flipping");
    expect(timerCopy("accusation", true)).toBe("to accuse the Mole");
  });

  it("starts the muted-safe final heartbeat at fifteen seconds", () => {
    expect(FINAL_HEARTBEAT_MS).toBe(15_000);
    expect(inFinalHeartbeatWindow(15_000)).toBe(true);
    expect(inFinalHeartbeatWindow(15_001)).toBe(false);
    expect(inFinalHeartbeatWindow(1)).toBe(true);
    expect(inFinalHeartbeatWindow(0)).toBe(false);
  });
});
