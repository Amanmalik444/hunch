import { z } from "zod";
import { CATEGORY_IDS } from "./meta.ts";

export const MODES = ["grid", "close", "blind"] as const;
export type Mode = (typeof MODES)[number];

export const IMPOSTER_SETUPS = ["one", "two", "spy_and_blind"] as const;
export type ImposterSetup = (typeof IMPOSTER_SETUPS)[number];

export const PACKS = ["builtin", "custom"] as const;
export const CLUE_SECONDS = [15, 20, 30, 45, 60] as const;
export const VOTE_SECONDS = [60, 90, 120, 180, 300] as const;
export const MAX_ROUNDS = 10;
export const TWO_IMPOSTER_MIN_PLAYERS = 7;
export const PEEK_MS = 40_000;
export const TIEBREAK_MS = 45_000;
export const STEAL_MS = 30_000;
export const STEAL_OPTIONS = 8;

export const CUSTOM_MAX_CHARS = 4000;
export const CUSTOM_MAX_WORDS = 200;
export const CUSTOM_WORD_MAX_LENGTH = 24;
export const CUSTOM_MIN_GRID_WORDS = 16;
export const CUSTOM_MIN_WORDS = 8;

export const MODE_INFO: Readonly<Record<Mode, { name: string; blurb: string }>> = {
  grid: {
    name: "Word Grid",
    blurb: "Everyone sees 16 words. The Flock knows which one is secret. The Black Sheep doesn't.",
  },
  close: {
    name: "Close Words",
    blurb: "Everyone gets a word. One of you got a slightly different one, and nobody knows who.",
  },
  blind: {
    name: "Blank Card",
    blurb: "The Flock gets the secret word. The Black Sheep gets a blank card and the topic.",
  },
};

export const IMPOSTER_INFO: Readonly<Record<ImposterSetup, string>> = {
  one: "1 Black Sheep",
  two: "2 Black Sheep",
  spy_and_blind: "Spy + Blank Card",
};

const unique = (items: readonly string[]) => new Set(items).size === items.length;

export const configSchema = z.object({
  mode: z.enum(MODES, { error: "Pick a mode" }),
  imposters: z.enum(IMPOSTER_SETUPS, { error: "Pick how many Black Sheep" }),
  pack: z.enum(PACKS, { error: "Pick a word pack" }),
  categories: z
    .array(z.enum(CATEGORY_IDS, { error: "Unknown category" }))
    .min(1, "Pick at least one category")
    .max(CATEGORY_IDS.length, "Too many categories")
    .refine(unique, "Each category can only be picked once"),
  custom: z
    .string({ error: "Custom words must be text" })
    .max(CUSTOM_MAX_CHARS, `Keep custom words under ${CUSTOM_MAX_CHARS} characters`),
  rounds: z
    .number({ error: "Pick the number of rounds" })
    .int("Rounds must be a whole number")
    .min(1, "Play at least 1 round")
    .max(MAX_ROUNDS, `Play at most ${MAX_ROUNDS} rounds`),
  clueSeconds: z.literal(CLUE_SECONDS, { error: "Pick a clue timer" }),
  voteSeconds: z.literal(VOTE_SECONDS, { error: "Pick a vote timer" }),
});
export type OddWoolConfig = z.infer<typeof configSchema>;

/** What everyone except the host sees: the custom words stay with the host. */
export const publicConfigSchema = configSchema.extend({
  customSummary: z.object({ words: z.number(), pairs: z.number() }).optional(),
});
export type OddWoolPublicConfig = z.infer<typeof publicConfigSchema>;

export function defaultConfig(): OddWoolConfig {
  return {
    mode: "grid",
    imposters: "one",
    pack: "builtin",
    categories: [...CATEGORY_IDS],
    custom: "",
    rounds: 5,
    clueSeconds: 30,
    voteSeconds: 120,
  };
}

const round = z.number().int().min(1).max(MAX_ROUNDS);
export const VOTE_STAGES = ["vote", "tiebreak"] as const;

/** Every action names its round (and turn or vote stage) so late duplicate taps become no-ops. */
export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("peeked"), round }),
  z.strictObject({ type: z.literal("clue_done"), round, turn: z.number().int().min(0).max(64) }),
  z.strictObject({
    type: z.literal("vote"),
    round,
    stage: z.enum(VOTE_STAGES),
    target: z.uuid(),
  }),
  z.strictObject({ type: z.literal("guess"), round, word: z.string().min(1).max(64) }),
  z.strictObject({ type: z.literal("next"), round }),
]);
export type OddWoolAction = z.infer<typeof actionSchema>;

export const PHASES = ["peek", "clues", "vote", "tiebreak", "steal", "result"] as const;
export type Phase = (typeof PHASES)[number];

export const IMPOSTER_ROLES = ["sheep", "spy"] as const;
export type ImposterRole = (typeof IMPOSTER_ROLES)[number];

export const OUTCOMES = ["wrong_pick", "tie", "no_votes", "stolen", "caught", "void"] as const;
export type Outcome = (typeof OUTCOMES)[number];

const ids = z.array(z.string());

export const viewSchema = z.object({
  phase: z.enum(PHASES),
  round: z.number(),
  rounds: z.number(),
  mode: z.enum(MODES),
  imposterCount: z.number(),
  players: z.array(z.object({ id: z.string(), score: z.number() })),
  /** Clue order: seat order starting from this round's starter. */
  order: ids,
  turn: z.number(),
  endsAt: z.number().nullable(),
  durationMs: z.number().int().nonnegative(),
  topic: z.string(),
  grid: ids.nullable(),
  me: z.object({
    /** `unknown` in Close Words: nobody can tell whether their word is the odd one. */
    role: z.enum(["flock", "sheep", "unknown"]),
    word: z.string().nullable(),
    secretIndex: z.number().nullable(),
  }),
  peeked: ids,
  voted: ids,
  myVote: z.string().nullable(),
  candidates: ids.nullable(),
  /** The last finished vote, revealed once it resolves. */
  votes: z.record(z.string(), z.string()).nullable(),
  accused: z.object({ id: z.string(), role: z.enum([...IMPOSTER_ROLES, "flock"]) }).nullable(),
  options: ids.nullable(),
  ready: ids,
  final: z.boolean(),
  reveal: z
    .object({
      imposters: z.record(z.string(), z.enum(IMPOSTER_ROLES)),
      secret: z.string(),
      secretIndex: z.number().nullable(),
      spyWord: z.string().nullable(),
      guess: z.string().nullable(),
      outcome: z.enum(OUTCOMES),
      gains: z.record(z.string(), z.number()),
    })
    .nullable(),
});
export type OddWoolView = z.infer<typeof viewSchema>;

export interface CustomPack {
  readonly words: readonly string[];
  readonly pairs: readonly (readonly [string, string])[];
}

const clean = (word: string) =>
  word
    .replace(/\p{Cc}/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Reads a pasted inside-joke pack. A line with one `/` is a close pair (`Chai / Coffee`);
 * any other line is a comma-separated word list. Words are trimmed, deduplicated
 * case-insensitively and capped at 24 characters and 200 words.
 */
export function parseCustomPack(text: string): CustomPack {
  const words: string[] = [];
  const pairs: (readonly [string, string])[] = [];
  const seen = new Set<string>();
  const add = (word: string): boolean => {
    const key = word.toLowerCase();
    if (seen.has(key)) return true;
    if (words.length >= CUSTOM_MAX_WORDS) return false;
    seen.add(key);
    words.push(word);
    return true;
  };
  const valid = (word: string) => word.length > 0 && word.length <= CUSTOM_WORD_MAX_LENGTH;
  const pairKeys = new Set<string>();
  for (const line of text.slice(0, CUSTOM_MAX_CHARS).split(/\r?\n/)) {
    const halves = line.split("/").map(clean);
    const [a, b] = halves;
    const isPair =
      halves.length === 2 &&
      a !== undefined &&
      b !== undefined &&
      valid(a) &&
      valid(b) &&
      a.toLowerCase() !== b.toLowerCase();
    if (isPair) {
      const key = [a.toLowerCase(), b.toLowerCase()].sort().join("/");
      if (!pairKeys.has(key) && add(a) && add(b)) {
        pairKeys.add(key);
        pairs.push([a, b]);
      }
      continue;
    }
    for (const word of line.split(/[,/]/).map(clean)) if (valid(word)) add(word);
  }
  return { words, pairs };
}

/** Why a custom pack cannot start a game in this mode, or `null` when it is big enough. */
export function customPackError(mode: Mode, pack: CustomPack): string | null {
  const count = pack.words.length;
  switch (mode) {
    case "grid":
      return count >= CUSTOM_MIN_GRID_WORDS
        ? null
        : `Word Grid needs at least ${CUSTOM_MIN_GRID_WORDS} custom words (you have ${count})`;
    case "blind":
      return count >= CUSTOM_MIN_WORDS
        ? null
        : `Blank Card needs at least ${CUSTOM_MIN_WORDS} custom words (you have ${count})`;
    case "close":
      if (pack.pairs.length === 0) return "Close Words needs at least one pair, like Chai / Coffee";
      return count >= CUSTOM_MIN_WORDS
        ? null
        : `Close Words needs at least ${CUSTOM_MIN_WORDS} custom words in total (you have ${count})`;
  }
}

/** Start checks shared by the engine and the lobby settings sheet. */
export function configError(playerCount: number, config: OddWoolConfig): string | null {
  if (config.imposters !== "one" && playerCount < TWO_IMPOSTER_MIN_PLAYERS) {
    return `${IMPOSTER_INFO[config.imposters]} needs ${TWO_IMPOSTER_MIN_PLAYERS} or more players`;
  }
  if (config.imposters === "spy_and_blind" && config.mode !== "close") {
    return "Spy + Blank Card only works in Close Words mode";
  }
  return config.pack === "custom"
    ? customPackError(config.mode, parseCustomPack(config.custom))
    : null;
}
