import type { SoundEngine } from "@mwp/ui";
import { createContext, useContext } from "react";

export const SoundContext = createContext<SoundEngine | null>(null);

export function useSound(): SoundEngine {
  const sound = useContext(SoundContext);
  if (!sound) throw new Error("useSound needs a SoundContext provider");
  return sound;
}
