import type { GameMeta } from "@mwp/core";

export const meta = {
  id: "hidden-mole",
  name: "Hidden Mole",
  tagline: "The word is hidden. The traitor is listening.",
  minPlayers: 4,
  maxPlayers: 10,
  minutes: [8, 15],
} as const satisfies GameMeta;
