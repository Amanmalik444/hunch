const presets = {
  tap: [[420, 0, 0.06]],
  turn: [
    [523, 0, 0.1],
    [659, 0.08, 0.14],
  ],
  screen: [
    [392, 0, 0.09],
    [523, 0.06, 0.12],
  ],
  cardFlip: [
    [740, 0, 0.1],
    [480, 0.04, 0.1],
  ],
  peekHold: [[262, 0, 0.18]],
  voteLock: [
    [330, 0, 0.14],
    [495, 0.06, 0.19],
  ],
  tickFinal10: [
    [140, 0, 0.08],
    [110, 0.12, 0.08],
  ],
  revealGood: [
    [392, 0, 0.24],
    [494, 0.04, 0.24],
    [587, 0.08, 0.3],
  ],
  revealCaught: [
    [311, 0, 0.16],
    [233, 0.12, 0.25],
  ],
  victory: [
    [392, 0, 0.2],
    [494, 0.1, 0.2],
    [587, 0.2, 0.3],
    [784, 0.3, 0.35],
  ],
  buzzer: [
    [98, 0, 0.32],
    [104, 0.02, 0.3],
  ],
  thud: [[88, 0, 0.14]],
  opening: [
    [95, 0.57, 0.16],
    [262, 0.82, 0.52],
    [330, 0.86, 0.48],
    [392, 0.9, 0.45],
  ],
} as const;

export const tabletopCues = [
  "tap",
  "turn",
  "screen",
  "cardFlip",
  "peekHold",
  "voteLock",
  "tickFinal10",
  "revealGood",
  "revealCaught",
  "victory",
  "buzzer",
  "thud",
] as const;
export type SoundCue = keyof typeof presets;

type Tone = readonly [frequency: number, delay: number, duration: number];

export class SoundEngine {
  private context: AudioContext | undefined;
  private muted = false;
  private playback = 0;
  private readonly sources = new Set<AudioScheduledSourceNode>();

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
  }

  /** Call synchronously inside a user gesture so later server-driven cues can play on iOS. */
  unlock(): void {
    if (this.muted || typeof AudioContext === "undefined") return;
    try {
      const context = (this.context ??= new AudioContext());
      if (context.state === "suspended") void context.resume().catch(() => undefined);
    } catch (error) {
      console.warn("Could not unlock audio", error);
    }
  }

  stop(): void {
    this.playback++;
    for (const source of this.sources) source.stop();
    this.sources.clear();
  }

  play(cue: SoundCue): Promise<void> {
    return this.schedule(presets[cue], cue === "opening");
  }

  /** A short marimba-like note `step` semitones above A3, for ascending reveal sequences. */
  note(step: number): Promise<void> {
    const frequency = 220 * 2 ** (Math.max(0, Math.min(36, step)) / 12);
    return this.schedule([[frequency, 0, 0.22]], false);
  }

  private async schedule(tones: readonly Tone[], riffle: boolean): Promise<void> {
    if (this.muted || typeof AudioContext === "undefined") return;
    const playback = this.playback;
    try {
      const context = (this.context ??= new AudioContext());
      if (context.state === "suspended") await context.resume();
      if (playback !== this.playback || context.state !== "running") return;
      const start = context.currentTime;
      if (riffle) this.shuffle(context, start);
      for (const [frequency, delay, duration] of tones) {
        const at = start + delay;
        const tone = context.createOscillator();
        tone.type = "triangle";
        tone.frequency.value = frequency;
        const gain = this.envelope(context, at, duration, 0.035);
        tone.connect(gain);
        tone.start(at);
        this.track(tone, gain);
        tone.stop(at + duration);
      }
    } catch (error) {
      console.warn("Could not play sound", error);
    }
  }

  private track(source: AudioScheduledSourceNode, gain: GainNode): void {
    this.sources.add(source);
    source.addEventListener(
      "ended",
      () => {
        this.sources.delete(source);
        source.disconnect();
        gain.disconnect();
      },
      { once: true },
    );
  }

  private envelope(context: AudioContext, at: number, duration: number, peak: number): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    gain.connect(context.destination);
    return gain;
  }

  private shuffle(context: AudioContext, start: number): void {
    const buffer = context.createBuffer(1, 2048, context.sampleRate);
    const random = crypto.getRandomValues(new Uint16Array(buffer.length));
    buffer.getChannelData(0).set(Float32Array.from(random, (sample) => sample / 32768 - 1));
    for (let index = 0; index < 7; index++) {
      const at = start + index * 0.055;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1250;
      const gain = this.envelope(context, at, buffer.duration, 0.075);
      noise.connect(filter).connect(gain);
      noise.start(at);
      this.track(noise, gain);
    }
  }
}

const patterns = { peek: [15], turn: [25, 40, 25] } as const;

/** Light Android haptics; a silent no-op where `navigator.vibrate` is unsupported (iOS Safari). */
export function haptic(kind: keyof typeof patterns): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate([...patterns[kind]]);
  }
}
