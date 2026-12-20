import { at, pick, shuffle } from "@mwp/core";
import type { GameContext, GameModule, RoomPlayer } from "@mwp/core";
import { z } from "zod";
import { CONTENT } from "./data/index.ts";
import { meta } from "./meta.ts";
import {
  ANSWERS,
  FLIP_MS,
  FOLLOWER_MIN_PLAYERS,
  GUESS_MS,
  MAX_ANSWER_LOG,
  PEEK_MS,
  actionSchema,
  configError,
  configSchema,
  defaultConfig,
} from "./protocol.ts";
import type {
  Answer,
  HiddenMoleAction,
  HiddenMoleConfig,
  HiddenMoleView,
  Outcome,
  Phase,
  ResultReason,
  Role,
} from "./protocol.ts";

interface PlayerState {
  readonly id: string;
}

interface AnswerLog {
  readonly seq: number;
  readonly askerId: string;
  readonly answer: Answer;
}

interface ResultState {
  readonly outcome: Outcome;
  readonly reason: ResultReason;
  readonly accusedId: string | null;
  readonly votes: Readonly<Record<string, string>>;
}

export interface HiddenMoleState {
  readonly pack: HiddenMoleConfig["pack"];
  readonly withFollower: boolean;
  readonly used: readonly string[];
  readonly players: readonly PlayerState[];
  readonly round: 1;
  readonly phase: Phase;
  readonly phaseStartedAt: number;
  readonly endsAt: number | null;
  readonly secretId: string;
  readonly secret: string;
  readonly masterId: string;
  readonly moleId: string;
  readonly followerId: string | null;
  readonly ready: readonly string[];
  readonly questionStartedAt: number | null;
  readonly elapsedGuessMs: number | null;
  readonly discussionDurationMs: number | null;
  readonly accusationEndsAt: number | null;
  readonly questionSeq: number;
  readonly questionCounts: Readonly<Record<string, number>>;
  readonly answers: readonly AnswerLog[];
  readonly guesserId: string | null;
  readonly votes: Readonly<Record<string, string>>;
  readonly result: ResultState | null;
}

const HISTORY_LIMIT = 24;
const historySchema = z.object({ used: z.array(z.string()).max(HISTORY_LIMIT).default([]) });
const hasOwn = (record: Readonly<Record<string, string>>, key: string) =>
  Object.hasOwn(record, key);
const own = (record: Readonly<Record<string, string>>, key: string) =>
  hasOwn(record, key) ? record[key] : undefined;
const ids = (state: HiddenMoleState) => state.players.map((player) => player.id);

type ActionResult = { ok: true; state: HiddenMoleState } | { ok: false; reason: string };
const ok = (state: HiddenMoleState): ActionResult => ({ ok: true, state });
const no = (reason: string): ActionResult => ({ ok: false, reason });

function parseHistory(history: unknown) {
  if (history === undefined) return { used: [] };
  return historySchema.parse(history);
}

function drawSecret(config: HiddenMoleConfig, used: readonly string[], rng: GameContext["rng"]) {
  const eligible = CONTENT.filter((entry) => config.pack === "mixed" || entry.pack === config.pack);
  const usedSet = new Set(used);
  const fresh = eligible.filter((entry) => !usedSet.has(entry.id));
  return pick(rng, fresh.length > 0 ? fresh : eligible);
}

function candidates(state: HiddenMoleState) {
  return ids(state).filter((id) => id !== state.masterId);
}

function roleFor(state: HiddenMoleState, playerId: string): Role {
  if (playerId === state.masterId) return "master";
  if (playerId === state.moleId) return "mole";
  if (playerId === state.followerId) return "follower";
  return "citizen";
}

function startQuestions(state: HiddenMoleState, nowMs: number): HiddenMoleState {
  return {
    ...state,
    phase: "question_phase",
    phaseStartedAt: nowMs,
    endsAt: nowMs + GUESS_MS,
    questionStartedAt: nowMs,
  };
}

function winners(state: HiddenMoleState, outcome: Outcome): string[] {
  if (outcome === "everyone_loses" || outcome === "void") return [];
  const moleTeam = [state.moleId, state.followerId].filter((id): id is string => id !== null);
  if (outcome === "mole_win") return moleTeam;
  return ids(state).filter((id) => !moleTeam.includes(id));
}

function finish(
  state: HiddenMoleState,
  outcome: Outcome,
  reason: ResultReason,
  accusedId: string | null = null,
  votes: Readonly<Record<string, string>> = state.votes,
): HiddenMoleState {
  return {
    ...state,
    phase: "result",
    phaseStartedAt: state.endsAt ?? state.phaseStartedAt,
    endsAt: null,
    votes,
    result: { outcome, reason, accusedId, votes },
  };
}

function timeout(state: HiddenMoleState): HiddenMoleState {
  return {
    ...finish(state, "everyone_loses", "guess_timeout"),
    elapsedGuessMs: GUESS_MS,
    discussionDurationMs: null,
  };
}

function beginAccusation(state: HiddenMoleState, nowMs: number): HiddenMoleState {
  const endsAt = state.accusationEndsAt ?? nowMs + (state.discussionDurationMs ?? 0);
  return {
    ...state,
    phase: "accusation_vote",
    phaseStartedAt: nowMs,
    endsAt,
  };
}

function beginFlip(state: HiddenMoleState, nowMs: number, guesserId: string): HiddenMoleState {
  const start = state.questionStartedAt ?? state.phaseStartedAt;
  const elapsedGuessMs = Math.max(0, Math.min(GUESS_MS, nowMs - start));
  const flipEndsAt = nowMs + FLIP_MS;
  return {
    ...state,
    phase: "word_solved_flip",
    phaseStartedAt: nowMs,
    endsAt: flipEndsAt,
    elapsedGuessMs,
    discussionDurationMs: elapsedGuessMs,
    accusationEndsAt: flipEndsAt + elapsedGuessMs,
    guesserId,
    votes: {},
  };
}

function resolveVote(state: HiddenMoleState): HiddenMoleState {
  const counts = new Map<string, number>();
  for (const target of Object.values(state.votes)) {
    counts.set(target, (counts.get(target) ?? 0) + 1);
  }
  const highest = Math.max(0, ...counts.values());
  if (highest === 0) return finish(state, "mole_win", "no_accusation");
  const top = candidates(state).filter((id) => counts.get(id) === highest);
  let accusedId: string;
  let reason: ResultReason = "wrong_accusation";
  if (top.length === 1) {
    accusedId = at(top, 0);
  } else {
    const guesserVote = state.guesserId === null ? undefined : own(state.votes, state.guesserId);
    if (guesserVote === undefined || !top.includes(guesserVote)) {
      return finish(state, "mole_win", "no_accusation");
    }
    accusedId = guesserVote;
    reason = "guesser_tiebreak";
  }
  if (accusedId === state.moleId)
    return finish(
      state,
      "citizens_win",
      reason === "wrong_accusation" ? "mole_caught" : reason,
      accusedId,
    );
  return finish(state, "mole_win", reason, accusedId);
}

function everyoneDone(state: HiddenMoleState, complete: (playerId: string) => boolean) {
  return state.players.every((player) => complete(player.id));
}

function applyAction(
  state: HiddenMoleState,
  playerId: string,
  action: HiddenMoleAction,
  ctx: GameContext,
): ActionResult {
  if (!ids(state).includes(playerId)) return no("You're not in this game");
  if (state.endsAt !== null && ctx.nowMs >= state.endsAt) return ok(onDeadline(state, ctx));
  switch (action.type) {
    case "role_ready": {
      if (state.phase !== "role_peek" || state.ready.includes(playerId)) return ok(state);
      const next = { ...state, ready: [...state.ready, playerId] };
      return ok(
        everyoneDone(next, (id) => next.ready.includes(id))
          ? startQuestions(next, ctx.nowMs)
          : next,
      );
    }
    case "answer_question": {
      if (state.phase !== "question_phase") return ok(state);
      if (playerId !== state.masterId) return no("Only the Master can answer questions");
      if (action.questionSeq !== state.questionSeq) return ok(state);
      if (action.askerId === state.masterId || !ids(state).includes(action.askerId)) {
        return no("Pick a player who asked the question");
      }
      const answer: Answer = action.answer;
      if (!ANSWERS.includes(answer)) return no("Choose Yes, No, or Unsure");
      return ok({
        ...state,
        questionSeq: state.questionSeq + 1,
        questionCounts: {
          ...state.questionCounts,
          [action.askerId]: (state.questionCounts[action.askerId] ?? 0) + 1,
        },
        answers: [
          ...state.answers,
          { seq: state.questionSeq, askerId: action.askerId, answer },
        ].slice(-MAX_ANSWER_LOG),
      });
    }
    case "word_guessed": {
      if (state.phase !== "question_phase") return ok(state);
      if (playerId !== state.masterId) return no("Only the Master can mark the word solved");
      if (action.questionSeq !== state.questionSeq) return ok(state);
      if (action.guesserId === state.masterId || !ids(state).includes(action.guesserId)) {
        return no("Pick the player who guessed the word");
      }
      return ok(beginFlip(state, ctx.nowMs, action.guesserId));
    }
    case "accuse": {
      if (state.phase !== "accusation_vote") return ok(state);
      if (!candidates(state).includes(action.targetId)) return no("Pick a player who can be Mole");
      if (action.targetId === playerId) return no("You can't accuse yourself");
      const current = own(state.votes, playerId);
      if (current === action.targetId) return ok(state);
      if (current !== undefined) return no("Your accusation is already locked");
      const next = { ...state, votes: { ...state.votes, [playerId]: action.targetId } };
      return ok(
        everyoneDone(next, (id) => own(next.votes, id) !== undefined) ? resolveVote(next) : next,
      );
    }
  }
}

function forceNextPhase(state: HiddenMoleState, ctx: GameContext): HiddenMoleState {
  switch (state.phase) {
    case "role_peek":
      return startQuestions(state, ctx.nowMs);
    case "question_phase":
      return timeout(state);
    case "word_solved_flip":
      return beginAccusation(state, ctx.nowMs);
    case "accusation_vote":
      return resolveVote(state);
    case "result":
      return state;
  }
}

function onDeadline(state: HiddenMoleState, ctx: GameContext): HiddenMoleState {
  switch (state.phase) {
    case "role_peek":
      return startQuestions(state, ctx.nowMs);
    case "question_phase":
      return timeout(state);
    case "word_solved_flip":
      return beginAccusation(state, ctx.nowMs);
    case "accusation_vote":
      return resolveVote(state);
    case "result":
      return state;
  }
}

function removePlayer(
  state: HiddenMoleState,
  playerId: string,
  ctx: GameContext,
): HiddenMoleState | null {
  if (!ids(state).includes(playerId)) return state;
  if (playerId === state.masterId || playerId === state.moleId || playerId === state.followerId) {
    return null;
  }
  const players = state.players.filter((player) => player.id !== playerId);
  if (players.length < meta.minPlayers) return null;
  const votes = Object.fromEntries(
    Object.entries(state.votes).filter(
      ([voter, target]) => voter !== playerId && target !== playerId,
    ),
  );
  const next: HiddenMoleState = {
    ...state,
    players,
    ready: state.ready.filter((id) => id !== playerId),
    answers: state.answers.filter((answer) => answer.askerId !== playerId),
    guesserId: state.guesserId === playerId ? null : state.guesserId,
    votes,
  };
  if (next.phase === "role_peek") {
    return everyoneDone(next, (id) => next.ready.includes(id))
      ? startQuestions(next, ctx.nowMs)
      : next;
  }
  if (next.phase === "accusation_vote") {
    return everyoneDone(next, (id) => own(next.votes, id) !== undefined) ? resolveVote(next) : next;
  }
  return next;
}

function timerFor(state: HiddenMoleState): HiddenMoleView["timer"] {
  if (state.phase === "result") return { kind: null, startedAt: null, endsAt: null, durationMs: 0 };
  if (state.phase === "role_peek") {
    return {
      kind: "peek",
      startedAt: state.phaseStartedAt,
      endsAt: state.endsAt,
      durationMs: PEEK_MS,
    };
  }
  if (state.phase === "question_phase") {
    return {
      kind: "guess",
      startedAt: state.questionStartedAt,
      endsAt: state.endsAt,
      durationMs: GUESS_MS,
    };
  }
  if (state.phase === "word_solved_flip") {
    return {
      kind: "flip",
      startedAt: state.phaseStartedAt,
      endsAt: state.endsAt,
      durationMs: FLIP_MS,
    };
  }
  return {
    kind: "accusation",
    startedAt:
      state.accusationEndsAt === null
        ? state.phaseStartedAt
        : state.accusationEndsAt - (state.discussionDurationMs ?? 0),
    endsAt: state.endsAt,
    durationMs: state.discussionDurationMs ?? 0,
  };
}

function projectStateForPlayer(state: HiddenMoleState, playerId: string): HiddenMoleView {
  const role = roleFor(state, playerId);
  const isResult = state.phase === "result";
  const allVoted = state.players
    .map((player) => player.id)
    .filter((id) => own(state.votes, id) !== undefined);
  return {
    phase: state.phase,
    round: 1,
    players: state.players.map(({ id }) => ({
      id,
      questionCount: Object.hasOwn(state.questionCounts, id) ? (state.questionCounts[id] ?? 0) : 0,
      ready: state.ready.includes(id),
      voteLocked: allVoted.includes(id),
    })),
    me: {
      role,
      secret: role === "master" || role === "mole" || isResult ? state.secret : null,
      knownMoleId: role === "follower" || isResult ? state.moleId : null,
    },
    timer: timerFor(state),
    questionSeq: state.questionSeq,
    answers: state.answers.map((answer) => ({ ...answer })),
    guesserId: state.guesserId,
    candidates: candidates(state),
    myVote: own(state.votes, playerId) ?? null,
    voted: allVoted,
    result:
      isResult && state.result
        ? {
            outcome: state.result.outcome,
            reason: state.result.reason,
            secret: state.secret,
            moleId: state.moleId,
            followerId: state.followerId,
            accusedId: state.result.accusedId,
            winners: winners(state, state.result.outcome),
            votes: { ...state.result.votes },
            elapsedGuessMs: state.elapsedGuessMs ?? 0,
            discussionDurationMs: state.discussionDurationMs ?? 0,
          }
        : null,
  };
}

function initGame(
  players: readonly RoomPlayer[],
  config: HiddenMoleConfig,
  ctx: GameContext,
  history?: unknown,
): HiddenMoleState {
  const order = shuffle(
    ctx.rng,
    players.map((player) => player.playerId),
  );
  const masterId = at(order, 0);
  const moleId = at(order, 1);
  const useFollower = config.follower && players.length >= FOLLOWER_MIN_PLAYERS;
  const followerId = useFollower ? at(order, 2) : null;
  const historyData = parseHistory(history);
  const entry = drawSecret(config, historyData.used, ctx.rng);
  return {
    pack: config.pack,
    withFollower: useFollower,
    used: [...historyData.used, entry.id].slice(-HISTORY_LIMIT),
    players: players.map((player) => ({ id: player.playerId })),
    round: 1,
    phase: "role_peek",
    phaseStartedAt: ctx.nowMs,
    endsAt: ctx.nowMs + PEEK_MS,
    secretId: entry.id,
    secret: entry.label,
    masterId,
    moleId,
    followerId,
    ready: [],
    questionStartedAt: null,
    elapsedGuessMs: null,
    discussionDurationMs: null,
    accusationEndsAt: null,
    questionSeq: 0,
    questionCounts: {},
    answers: [],
    guesserId: null,
    votes: {},
    result: null,
  };
}

export const hiddenMole: GameModule<
  HiddenMoleState,
  HiddenMoleAction,
  HiddenMoleConfig,
  HiddenMoleView
> = {
  id: meta.id,
  version: 1,
  minPlayers: meta.minPlayers,
  maxPlayers: meta.maxPlayers,
  configSchema,
  actionSchema,
  defaultConfig,
  startError: configError,
  initGame,
  exportHistory: (state) => ({ used: state.used.slice(-HISTORY_LIMIT) }),
  applyAction,
  projectStateForPlayer,
  isGameOver: (state) => state.phase === "result",
  phaseKey: (state) => `${state.round}:${state.phase}:${state.questionSeq}`,
  nextDeadline: (state) => state.endsAt,
  onDeadline,
  forceNextPhase,
  removePlayer,
};
