import type { GameMeta } from "@mwp/core";

export const meta = {
  id: "odd-wool",
  name: "Odd Wool",
  tagline: "Everyone has the word. Almost.",
  minPlayers: 3,
  maxPlayers: 12,
  minutes: [10, 25],
} as const satisfies GameMeta;

export const CATEGORY_IDS = [
  "bollywood",
  "cricket",
  "street_food",
  "desi_life",
  "travel",
  "tech",
  "office",
  "shaadi",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_LABELS: Readonly<Record<CategoryId, string>> = {
  bollywood: "Bollywood",
  cricket: "Cricket",
  street_food: "Street Food",
  desi_life: "Desi Life",
  travel: "Cities & Travel",
  tech: "Pop Culture & Tech",
  office: "Office Life",
  shaadi: "Shaadi Season",
};
