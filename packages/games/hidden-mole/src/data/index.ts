import type { SecretEntry } from "../content.ts";
import { DESI_CATEGORIES, DESI_PACK } from "./desi.ts";
import type { WordCategory } from "./desi.ts";
import { GLOBAL_CATEGORIES, GLOBAL_PACK } from "./global.ts";

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function entries(
  pack: "desi" | "global",
  categories: readonly WordCategory[],
): readonly SecretEntry[] {
  return categories.flatMap(({ category, words }, categoryIndex) =>
    words.map((label, wordIndex) => ({
      id: `${pack}-${slug(category)}-${categoryIndex}-${wordIndex}`,
      label,
      category,
      pack,
      difficulty: wordIndex % 3 === 0 ? "medium" : "easy",
    })),
  );
}

export const DESI_CONTENT = entries(DESI_PACK, DESI_CATEGORIES);
export const GLOBAL_CONTENT = entries(GLOBAL_PACK, GLOBAL_CATEGORIES);
export const CONTENT = [...DESI_CONTENT, ...GLOBAL_CONTENT] as const;
