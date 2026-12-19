import { afterEach, describe, expect, it, vi } from "vitest";
import { SoundEngine, haptic } from "./SoundEngine.ts";

class FakeParam {
  value = 0;
  setValueAtTime(): void {}
  exponentialRampToValueAtTime(): void {}
}

class FakeNode {
  connect<T>(node: T): T {
    return node;
  }
  disconnect(): void {}
}

class FakeSource extends FakeNode {
  readonly frequency = new FakeParam();
  type = "";
  buffer: unknown = null;
  started = false;
  stopped = false;
  start(): void {
    this.started = true;
  }
  stop(when?: number): void {
    if (when === undefined) this.stopped = true;
  }
  addEventListener(): void {}
}

const contexts: FakeContext[] = [];

class FakeContext {
  state: "suspended" | "running" = "suspended";
  readonly currentTime = 0;
  readonly sampleRate = 48_000;
  readonly destination = new FakeNode();
  readonly sources: FakeSource[] = [];
  resumeGate: Promise<void> = Promise.resolve();
  readonly resume = vi.fn(async () => {
    await this.resumeGate;
    this.state = "running";
  });
  constructor() {
    contexts.push(this);
  }
  createOscillator(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBufferSource(): FakeSource {
    return this.createOscillator();
  }
  createGain(): FakeNode & { gain: FakeParam } {
    return Object.assign(new FakeNode(), { gain: new FakeParam() });
  }
  createBiquadFilter(): FakeNode & { type: string; frequency: FakeParam } {
    return Object.assign(new FakeNode(), { type: "", frequency: new FakeParam() });
  }
  createBuffer(_channels: number, length: number) {
    return { length, duration: length / 48_000, getChannelData: () => new Float32Array(length) };
  }
}

afterEach(() => {
  contexts.length = 0;
  vi.unstubAllGlobals();
});

describe("SoundEngine", () => {
  it("does not create an audio context while muted", async () => {
    const constructor = vi.fn();
    vi.stubGlobal("AudioContext", constructor);
    const engine = new SoundEngine();
    engine.setMuted(true);
    engine.unlock();
    await engine.play("opening");
    expect(constructor).not.toHaveBeenCalled();
  });

  it("allows play when Web Audio is unavailable", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const engine = new SoundEngine();
    engine.unlock();
    await expect(engine.play("tap")).resolves.toBeUndefined();
  });

  it("creates and resumes the context synchronously inside the unlocking gesture", () => {
    vi.stubGlobal("AudioContext", FakeContext);
    new SoundEngine().unlock();
    expect(contexts).toHaveLength(1);
    expect(contexts[0]?.resume).toHaveBeenCalledTimes(1);
  });

  it("stops every scheduled tone when stopped or muted", async () => {
    vi.stubGlobal("AudioContext", FakeContext);
    const engine = new SoundEngine();
    await engine.play("victory");
    const sources = contexts[0]?.sources ?? [];
    expect(sources).toHaveLength(4);
    expect(sources.every((source) => source.started && !source.stopped)).toBe(true);
    engine.setMuted(true);
    expect(sources.every((source) => source.stopped)).toBe(true);
  });

  it("drops a cue that was still waiting for the context to resume when stopped", async () => {
    vi.stubGlobal("AudioContext", FakeContext);
    const engine = new SoundEngine();
    engine.unlock();
    const context = contexts[0];
    if (!context) throw new Error("context missing");
    let release = () => {};
    context.state = "suspended";
    context.resumeGate = new Promise((resolve) => {
      release = resolve;
    });
    const pending = engine.play("opening");
    engine.stop();
    release();
    await pending;
    expect(context.sources).toHaveLength(0);
  });
});

describe("haptic", () => {
  it("uses the peek and turn vibration patterns", () => {
    const vibrate = vi.fn();
    vi.stubGlobal("navigator", { vibrate });
    haptic("peek");
    haptic("turn");
    expect(vibrate.mock.calls).toEqual([[[15]], [[25, 40, 25]]]);
  });

  it("is a silent no-op without the Vibration API", () => {
    vi.stubGlobal("navigator", {});
    expect(() => {
      haptic("turn");
    }).not.toThrow();
  });
});
