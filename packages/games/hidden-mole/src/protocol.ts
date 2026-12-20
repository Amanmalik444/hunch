import { z } from "zod";

export const PACKS = ["mixed", "desi", "global"] as const;
export const PEEK_MS = 20_000;
export const GUESS_MS = 300_000;
export const FLIP_MS = 700;
export const FOLLOWER_MIN_PLAYERS = 6;
export const MIN_QUESTION_SEQ = 0;
export const MAX_ANSWER_LOG = 200;

export const configSchema = z.strictObject({
  pack: z.enum(PACKS, { error: "Pick a word pack" }),
  follower: z.boolean({ error: "Choose whether to include the Follower" }),
});
export type HiddenMoleConfig = z.infer<typeof configSchema>;

export function defaultConfig(): HiddenMoleConfig {
  return { pack: "mixed", follower: false };
}

export function configError(playerCount: number, config: HiddenMoleConfig): string | null {
  if (config.follower && playerCount < FOLLOWER_MIN_PLAYERS) {
    return `Follower needs ${FOLLOWER_MIN_PLAYERS} or more players`;
  }
  return null;
}

const questionSeq = z.number().int("Question number must be a whole number").min(MIN_QUESTION_SEQ);

const round = z.literal(1);

export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("role_ready"), round }),
  z.strictObject({
    type: z.literal("answer_question"),
    round,
    questionSeq,
    askerId: z.uuid(),
    answer: z.enum(["yes", "no", "unsure"]),
  }),
  z.strictObject({
    type: z.literal("word_guessed"),
    round,
    questionSeq,
    guesserId: z.uuid(),
  }),
  z.strictObject({ type: z.literal("accuse"), round, targetId: z.uuid() }),
]);
export type HiddenMoleAction = z.infer<typeof actionSchema>;

export const PHASES = [
  "role_peek",
  "question_phase",
  "word_solved_flip",
  "accusation_vote",
  "result",
] as const;
export type Phase = (typeof PHASES)[number];

export const ROLES = ["master", "mole", "follower", "citizen"] as const;
export type Role = (typeof ROLES)[number];
export const ANSWERS = ["yes", "no", "unsure"] as const;
export type Answer = (typeof ANSWERS)[number];
export const OUTCOMES = ["citizens_win", "mole_win", "everyone_loses", "void"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const RESULT_REASONS = [
  "mole_caught",
  "wrong_accusation",
  "guesser_tiebreak",
  "no_accusation",
  "guess_timeout",
  "void",
] as const;
export type ResultReason = (typeof RESULT_REASONS)[number];

const playerIds = z.array(z.uuid());

export const viewSchema = z.strictObject({
  phase: z.enum(PHASES),
  round: z.literal(1),
  players: z.array(
    z.strictObject({
      id: z.uuid(),
      questionCount: z.number().int().nonnegative(),
      ready: z.boolean(),
      voteLocked: z.boolean(),
    }),
  ),
  me: z.strictObject({
    role: z.enum(ROLES),
    secret: z.string().nullable(),
    knownMoleId: z.uuid().nullable(),
  }),
  timer: z.strictObject({
    kind: z.enum(["peek", "guess", "flip", "accusation"]).nullable(),
    startedAt: z.number().nullable(),
    endsAt: z.number().nullable(),
    durationMs: z.number().int().nonnegative(),
  }),
  questionSeq: z.number().int().nonnegative(),
  answers: z.array(
    z.strictObject({
      seq: z.number().int().nonnegative(),
      askerId: z.uuid(),
      answer: z.enum(ANSWERS),
    }),
  ),
  guesserId: z.uuid().nullable(),
  candidates: playerIds,
  myVote: z.uuid().nullable(),
  voted: playerIds,
  result: z
    .strictObject({
      outcome: z.enum(OUTCOMES),
      reason: z.enum(RESULT_REASONS),
      secret: z.string(),
      moleId: z.uuid(),
      followerId: z.uuid().nullable(),
      accusedId: z.uuid().nullable(),
      winners: playerIds,
      votes: z.record(z.string(), z.string()),
      elapsedGuessMs: z.number().int().nonnegative(),
      discussionDurationMs: z.number().int().nonnegative(),
    })
    .nullable(),
});
export type HiddenMoleView = z.infer<typeof viewSchema>;
