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
  "music",
  "campus",
  "heartland",
  "street_food",
  "shaadi",
  "desi_life",
  "careers",
  "office",
  "travel",
  "cricket",
  "tech",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_LABELS: Readonly<Record<CategoryId, string>> = {
  bollywood: "Bollywood",
  music: "Music & Mehfil",
  campus: "Campus & JMI '23",
  heartland: "Delhi to Patna",
  street_food: "Street Food",
  shaadi: "Shaadi Season",
  desi_life: "Desi Life",
  careers: "Code, Fly & MBA",
  office: "Office Life",
  travel: "Cities & Travel",
  cricket: "Cricket",
  tech: "Pop Culture & Tech",
};
