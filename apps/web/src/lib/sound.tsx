import type { SoundEngine } from "@mwp/ui";
import { createContext, useContext, useEffect, useRef } from "react";

export const SoundContext = createContext<SoundEngine | null>(null);

export function useSound(): SoundEngine {
  const sound = useContext(SoundContext);
  if (!sound) throw new Error("useSound needs a SoundContext provider");
  return sound;
}

/** Cue meaningful screen changes, but not the initial screen or temporary loading states. */
export function useScreenSound(screen: string | null): void {
  const sound = useSound();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (screen === null) return;
    if (previous.current !== null && previous.current !== screen) void sound.play("screen");
    previous.current = screen;
  }, [screen, sound]);
}
