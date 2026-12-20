import { at, pick, sample, shuffle } from "@mwp/core";
import type { GameContext, GameModule, Rng, RoomPlayer } from "@mwp/core";
import { z } from "zod";
import { CONTENT } from "./data/index.ts";
import { CATEGORY_IDS, CATEGORY_LABELS, meta } from "./meta.ts";
import type { CategoryId } from "./meta.ts";
import {
  STEAL_MS,
  STEAL_OPTIONS,
  TIEBREAK_MS,
  TWO_IMPOSTER_MIN_PLAYERS,
  PEEK_MS,
  actionSchema,
  configError,
  configSchema,
  customPackError,
  defaultConfig,
  parseCustomPack,
} from "./protocol.ts";
import type {
  ImposterRole,
  ImposterSetup,
  Mode,
  OddWoolAction,
  OddWoolConfig,
  OddWoolPublicConfig,
  OddWoolView,
  Outcome,
  Phase,
} from "./protocol.ts";

type Pair = readonly [string, string];

export type Deck =
  | { readonly kind: "builtin"; readonly categories: readonly CategoryId[] }
  | { readonly kind: "custom"; readonly words: readonly string[]; readonly pairs: readonly Pair[] };

export interface OddWoolState {
  readonly mode: Mode;
  readonly setup: ImposterSetup;
  readonly rounds: number;
  readonly clueMs: number;
  readonly voteMs: number;
  readonly deck: Deck;
  /** Recent content keys in the room, so rounds and replays avoid the same topic or pair. */
  readonly used: readonly string[];
  /** Private recent Black Sheep selections, including the current round. */
  readonly roleHistory: readonly (readonly string[])[];
  readonly players: readonly { readonly id: string; readonly score: number }[];
  readonly round: number;
  readonly phase: Phase;
  readonly endsAt: number | null;
  readonly topic: string;
  readonly grid: readonly string[] | null;
  readonly secret: string;
  readonly secretIndex: number | null;
  readonly spyWord: string | null;
  readonly options: readonly string[];
  readonly imposters: Readonly<Record<string, ImposterRole>>;
  readonly order: readonly string[];
  readonly turn: number;
  readonly peeked: readonly string[];
  readonly votes: Readonly<Record<string, string>>;
  readonly candidates: readonly string[] | null;
  /** The last resolved vote; the tiebreak's if there was one, so it decides scoring. */
  readonly lastVotes: Readonly<Record<string, string>> | null;
  readonly accused: string | null;
  readonly guess: string | null;
  readonly outcome: Outcome | null;
  readonly gains: Readonly<Record<string, number>> | null;
  readonly ready: readonly string[];
}

const CUSTOM_TOPIC = "Inside jokes";
const ROLE_HISTORY_ROUNDS = 10;
const CONTENT_HISTORY_ROUNDS = 24;
const roleHistorySchema = z.array(z.array(z.uuid()).min(1).max(2)).max(ROLE_HISTORY_ROUNDS);
const gameHistorySchema = z.object({
  roleHistory: roleHistorySchema.default([]),
  used: z.array(z.string()).max(CONTENT_HISTORY_ROUNDS).default([]),
});
const lower = (word: string) => word.toLowerCase();

function own<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function omit<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([candidate]) => candidate !== key));
}

interface RoundContent {
  readonly key: string;
  readonly topic: string;
  readonly grid: readonly string[] | null;
  readonly secretIndex: number | null;
  readonly secret: string;
  readonly spyWord: string | null;
  readonly options: readonly string[];
}

function fresh<T>(
  items: readonly T[],
  used: ReadonlySet<string>,
  key: (item: T) => string,
): readonly T[] {
  const unused = items.filter((item) => !used.has(key(item)));
  return unused.length > 0 ? unused : items;
}

function parseGameHistory(history: unknown) {
  if (history === undefined) return { roleHistory: [], used: [] };
  if (Array.isArray(history)) {
    return { roleHistory: roleHistorySchema.parse(history), used: [] };
  }
  return gameHistorySchema.parse(history);
}

/** Up to `count` distinct words from `pool`, skipping `exclude` case-insensitively. */
function decoys(rng: Rng, pool: readonly string[], exclude: readonly string[], count: number) {
  const seen = new Set(exclude.map(lower));
  const unique: string[] = [];
  for (const word of pool) {
    if (seen.has(lower(word))) continue;
    seen.add(lower(word));
    unique.push(word);
  }
  return sample(rng, unique, count);
}

const orient = (rng: Rng, [a, b]: Pair): Pair => (rng(2) === 0 ? [a, b] : [b, a]);

function wordRound(
  rng: Rng,
  mode: "grid" | "blind",
  key: string,
  topic: string,
  pool: readonly string[],
  secret: string,
): RoundContent {
  const base = { key, topic, secret, spyWord: null };
  if (mode === "grid") {
    const grid = shuffle(rng, [secret, ...decoys(rng, pool, [secret], 15)]);
    return { ...base, grid, secretIndex: grid.indexOf(secret), options: grid };
  }
  const options = shuffle(rng, [secret, ...decoys(rng, pool, [secret], STEAL_OPTIONS - 1)]);
  return { ...base, grid: null, secretIndex: null, options };
}

function closeRound(rng: Rng, key: string, topic: string, pair: Pair, pool: readonly string[]) {
  const [secret, spyWord] = orient(rng, pair);
  const options = shuffle(rng, [
    secret,
    ...decoys(rng, pool, [secret, spyWord], STEAL_OPTIONS - 1),
  ]);
  return { key, topic, grid: null, secretIndex: null, secret, spyWord, options };
}

function drawBuiltin(
  categories: readonly CategoryId[],
  mode: Mode,
  used: ReadonlySet<string>,
  rng: Rng,
): RoundContent {
  if (mode === "close") {
    const pairs = categories.flatMap((category) =>
      CONTENT[category].pairs.map((pair, index) => ({
        category,
        pair,
        key: `p:${category}:${index}`,
      })),
    );
    const { category, pair, key } = pick(
      rng,
      fresh(pairs, used, (item) => item.key),
    );
    const pool = CONTENT[category].pairs.flat();
    return closeRound(rng, key, CATEGORY_LABELS[category], pair, pool);
  }
  const topics = categories.flatMap((category) => CONTENT[category].grids);
  const topic = pick(
    rng,
    fresh(topics, used, (grid) => `g:${grid.id}`),
  );
  return wordRound(rng, mode, `g:${topic.id}`, topic.topic, topic.words, pick(rng, topic.words));
}

function drawContent(deck: Deck, mode: Mode, used: ReadonlySet<string>, rng: Rng): RoundContent {
  if (deck.kind === "builtin") return drawBuiltin(deck.categories, mode, used, rng);
  // Start checks stop small packs; fall back to the built-in words if one ever slips through.
  if (customPackError(mode, deck) !== null) return drawBuiltin(CATEGORY_IDS, mode, used, rng);
  if (mode === "close") {
    const pairKey = ([a, b]: Pair) => `c:${lower(a)}/${lower(b)}`;
    const pair = pick(rng, fresh(deck.pairs, used, pairKey));
    return closeRound(rng, pairKey(pair), CUSTOM_TOPIC, pair, deck.words);
  }
  const wordKey = (word: string) => `w:${lower(word)}`;
  const secret = pick(rng, fresh(deck.words, used, wordKey));
  return wordRound(rng, mode, wordKey(secret), CUSTOM_TOPIC, deck.words, secret);
}

function imposterRole(mode: Mode, setup: ImposterSetup, index: number): ImposterRole {
  if (mode !== "close") return "sheep";
  return setup === "spy_and_blind" && index === 1 ? "sheep" : "spy";
}

/** A Black Sheep holding a blank card; they never open the clue round. */
const isBlank = (mode: Mode, role: ImposterRole | undefined) => role === "sheep" && mode !== "grid";

function pickImposters(
  rng: Rng,
  ids: readonly string[],
  history: readonly (readonly string[])[],
  count: number,
) {
  const remaining = [...ids];
  const selected: string[] = [];
  for (let i = 0; i < count; i++) {
    const weights = remaining.map((id) => {
      const recent = history.filter((round) => round.includes(id)).length;
      // Each recent selection halves the weight, up to 16:1, without excluding anyone.
      return 16 >> Math.min(recent, 4);
    });
    let ticket = rng(weights.reduce((sum, weight) => sum + weight, 0));
    let index = 0;
    while (ticket >= at(weights, index)) {
      ticket -= at(weights, index);
      index++;
    }
    selected.push(at(remaining, index));
    remaining.splice(index, 1);
  }
  return selected;
}

function startRound(state: OddWoolState, round: number, ctx: GameContext): OddWoolState {
  const content = drawContent(state.deck, state.mode, new Set(state.used), ctx.rng);
  const ids = state.players.map((player) => player.id);
  const twoImposters = state.setup !== "one" && ids.length >= TWO_IMPOSTER_MIN_PLAYERS;
  const imposters: Record<string, ImposterRole> = {};
  const selected = pickImposters(ctx.rng, ids, state.roleHistory, twoImposters ? 2 : 1);
  selected.forEach((id, index) => {
    imposters[id] = imposterRole(state.mode, state.setup, index);
  });
  const starter = pick(
    ctx.rng,
    ids.filter((id) => !isBlank(state.mode, own(imposters, id))),
  );
  const start = ids.indexOf(starter);
  return {
    ...state,
    used: [...state.used, content.key].slice(-CONTENT_HISTORY_ROUNDS),
    roleHistory: [...state.roleHistory, selected].slice(-ROLE_HISTORY_ROUNDS),
    round,
    phase: "peek",
    endsAt: ctx.nowMs + PEEK_MS,
    topic: content.topic,
    grid: content.grid,
    secret: content.secret,
    secretIndex: content.secretIndex,
    spyWord: content.spyWord,
    options: content.options,
    imposters,
    order: [...ids.slice(start), ...ids.slice(0, start)],
    turn: 0,
    peeked: [],
    votes: {},
    candidates: null,
    lastVotes: null,
    accused: null,
    guess: null,
    outcome: null,
    gains: null,
    ready: [],
  };
}

const everyone = (state: OddWoolState, done: (id: string) => boolean) =>
  state.players.every((player) => done(player.id));

const toClues = (state: OddWoolState, ctx: GameContext): OddWoolState => ({
  ...state,
  phase: "clues",
  turn: 0,
  endsAt: ctx.nowMs + state.clueMs,
});

const toVote = (state: OddWoolState, ctx: GameContext): OddWoolState => ({
  ...state,
  phase: "vote",
  votes: {},
  candidates: null,
  endsAt: ctx.nowMs + state.voteMs,
});

function nextTurn(state: OddWoolState, ctx: GameContext): OddWoolState {
  const turn = state.turn + 1;
  if (turn >= state.order.length) return toVote(state, ctx);
  return { ...state, turn, endsAt: ctx.nowMs + state.clueMs };
}

function roundGains(state: OddWoolState, outcome: Outcome): Record<string, number> {
  const gains: Record<string, number> = {};
  for (const { id } of state.players) {
    const imposter = own(state.imposters, id) !== undefined;
    const caughtVote = state.lastVotes !== null && own(state.lastVotes, id) === state.accused;
    switch (outcome) {
      case "wrong_pick":
      case "tie":
      case "no_votes":
        gains[id] = imposter ? 2 : 0;
        break;
      case "stolen":
        gains[id] = imposter ? 1 : 0;
        break;
      case "caught":
        gains[id] = imposter ? 0 : caughtVote ? 2 : 1;
        break;
      case "void":
        gains[id] = 0;
    }
  }
  return gains;
}

function finish(state: OddWoolState, outcome: Outcome): OddWoolState {
  const gains = roundGains(state, outcome);
  return {
    ...state,
    phase: "result",
    endsAt: null,
    outcome,
    gains,
    players: state.players.map(({ id, score }) => ({ id, score: score + (gains[id] ?? 0) })),
    ready: [],
  };
}

function accuse(state: OddWoolState, id: string, ctx: GameContext): OddWoolState {
  const accused = { ...state, accused: id };
  if (own(state.imposters, id) === undefined) return finish(accused, "wrong_pick");
  return { ...accused, phase: "steal", endsAt: ctx.nowMs + STEAL_MS };
}

function resolveVote(state: OddWoolState, ctx: GameContext): OddWoolState {
  const counts = new Map<string, number>();
  for (const target of Object.values(state.votes))
    counts.set(target, (counts.get(target) ?? 0) + 1);
  const most = Math.max(0, ...counts.values());
  const resolved: OddWoolState = { ...state, votes: {}, lastVotes: state.votes };
  if (most === 0) return finish(resolved, "no_votes");
  const top = state.players.map((player) => player.id).filter((id) => counts.get(id) === most);
  if (top.length === 1) return accuse(resolved, at(top, 0), ctx);
  if (state.phase === "tiebreak") return finish(resolved, "tie");
  return { ...resolved, phase: "tiebreak", candidates: top, endsAt: ctx.nowMs + TIEBREAK_MS };
}

const isGameOver = (state: OddWoolState) => state.phase === "result" && state.round >= state.rounds;

const advance = (state: OddWoolState, ctx: GameContext) =>
  isGameOver(state) ? state : startRound(state, state.round + 1, ctx);

const stealFailed = (state: OddWoolState) => finish({ ...state, guess: null }, "caught");

type Result = { ok: true; state: OddWoolState } | { ok: false; reason: string };
const ok = (state: OddWoolState): Result => ({ ok: true, state });
const no = (reason: string): Result => ({ ok: false, reason });

function applyAction(
  state: OddWoolState,
  playerId: string,
  action: OddWoolAction,
  ctx: GameContext,
): Result {
  if (!state.players.some((player) => player.id === playerId)) return no("You're not in this game");
  // Late taps from an earlier round, turn or vote are harmless repeats, not errors.
  if (action.round !== state.round) return ok(state);
  switch (action.type) {
    case "peeked": {
      if (state.phase !== "peek" || state.peeked.includes(playerId)) return ok(state);
      const next = { ...state, peeked: [...state.peeked, playerId] };
      return ok(everyone(next, (id) => next.peeked.includes(id)) ? toClues(next, ctx) : next);
    }
    case "clue_done": {
      if (state.phase !== "clues" || action.turn !== state.turn) return ok(state);
      if (state.order[state.turn] !== playerId)
        return no("Only the player giving a clue can end it");
      return ok(nextTurn(state, ctx));
    }
    case "vote": {
      if (state.phase !== action.stage) return ok(state);
      if (action.target === playerId) return no("You can't vote for yourself");
      if (!state.players.some((player) => player.id === action.target)) {
        return no("Pick someone who is still playing");
      }
      if (state.candidates !== null && !state.candidates.includes(action.target)) {
        return no("Pick one of the tied players");
      }
      if (own(state.votes, playerId) === action.target) return ok(state);
      const next = { ...state, votes: { ...state.votes, [playerId]: action.target } };
      return ok(
        everyone(next, (id) => own(next.votes, id) !== undefined) ? resolveVote(next, ctx) : next,
      );
    }
    case "guess": {
      if (state.phase !== "steal") return ok(state);
      if (state.accused !== playerId) return no("Only the caught player can steal the word");
      if (!state.options.includes(action.word)) return no("Pick one of the words on screen");
      const guessed = { ...state, guess: action.word };
      return ok(finish(guessed, action.word === state.secret ? "stolen" : "caught"));
    }
    case "next": {
      if (state.phase !== "result" || state.ready.includes(playerId)) return ok(state);
      const next = { ...state, ready: [...state.ready, playerId] };
      return ok(everyone(next, (id) => next.ready.includes(id)) ? advance(next, ctx) : next);
    }
  }
}

function forceNextPhase(state: OddWoolState, ctx: GameContext): OddWoolState {
  switch (state.phase) {
    case "peek":
      return toClues(state, ctx);
    case "clues":
      return toVote(state, ctx);
    case "vote":
    case "tiebreak":
      return resolveVote(state, ctx);
    case "steal":
      return stealFailed(state);
    case "result":
      return advance(state, ctx);
  }
}

function onDeadline(state: OddWoolState, ctx: GameContext): OddWoolState {
  switch (state.phase) {
    case "peek":
      return toClues(state, ctx);
    case "clues":
      return nextTurn(state, ctx);
    case "vote":
    case "tiebreak":
      return resolveVote(state, ctx);
    case "steal":
      return stealFailed(state);
    case "result":
      return state;
  }
}

function removePlayer(
  state: OddWoolState,
  playerId: string,
  ctx: GameContext,
): OddWoolState | null {
  if (!state.players.some((player) => player.id === playerId)) return state;
  const players = state.players.filter((player) => player.id !== playerId);
  if (players.length < meta.minPlayers) return null;
  const without = (ids: readonly string[]) => ids.filter((id) => id !== playerId);
  const keepVote = ([voter, target]: [string, string]) => voter !== playerId && target !== playerId;
  const next: OddWoolState = {
    ...state,
    players,
    imposters: omit(state.imposters, playerId),
    order: without(state.order),
    peeked: without(state.peeked),
    ready: without(state.ready),
    votes: Object.fromEntries(Object.entries(state.votes).filter(keepVote)),
    lastVotes:
      state.lastVotes && Object.fromEntries(Object.entries(state.lastVotes).filter(keepVote)),
    candidates: state.candidates && without(state.candidates),
    accused: state.accused === playerId ? null : state.accused,
    gains: state.gains && omit(state.gains, playerId),
  };
  if (state.phase === "result") {
    return everyone(next, (id) => next.ready.includes(id)) ? advance(next, ctx) : next;
  }
  // Without one of its Black Sheep the round cannot be scored fairly.
  if (own(state.imposters, playerId) !== undefined) return finish(next, "void");
  const voted = () => everyone(next, (id) => own(next.votes, id) !== undefined);
  switch (state.phase) {
    case "peek":
      return everyone(next, (id) => next.peeked.includes(id)) ? toClues(next, ctx) : next;
    case "clues": {
      const removedAt = state.order.indexOf(playerId);
      const turn = removedAt < state.turn ? state.turn - 1 : state.turn;
      if (turn >= next.order.length) return toVote(next, ctx);
      const endsAt = removedAt === state.turn ? ctx.nowMs + state.clueMs : state.endsAt;
      return { ...next, turn, endsAt };
    }
    case "vote":
      return voted() ? resolveVote(next, ctx) : next;
    case "tiebreak": {
      const [only, ...rest] = next.candidates ?? [];
      if (only !== undefined && rest.length === 0) return accuse({ ...next, votes: {} }, only, ctx);
      return voted() ? resolveVote(next, ctx) : next;
    }
    case "steal":
      return next;
  }
}

function card(state: OddWoolState, role: ImposterRole | undefined): OddWoolView["me"] {
  if (role === "sheep") return { role: "sheep", word: null, secretIndex: null };
  if (state.mode === "close") {
    return {
      role: "unknown",
      word: role === "spy" ? state.spyWord : state.secret,
      secretIndex: null,
    };
  }
  return { role: "flock", word: state.secret, secretIndex: state.secretIndex };
}

function projectStateForPlayer(state: OddWoolState, playerId: string): OddWoolView {
  const result = state.phase === "result";
  const settled = state.phase === "tiebreak" || state.phase === "steal" || result;
  const stealing =
    state.phase === "steal" ||
    (result && (state.outcome === "stolen" || state.outcome === "caught"));
  return {
    phase: state.phase,
    round: state.round,
    rounds: state.rounds,
    mode: state.mode,
    imposterCount: Object.keys(state.imposters).length,
    players: state.players.map(({ id, score }) => ({ id, score })),
    order: [...state.order],
    turn: state.turn,
    endsAt: state.endsAt,
    durationMs:
      state.phase === "peek"
        ? PEEK_MS
        : state.phase === "clues"
          ? state.clueMs
          : state.phase === "vote"
            ? state.voteMs
            : state.phase === "tiebreak"
              ? TIEBREAK_MS
              : state.phase === "steal"
                ? STEAL_MS
                : 0,
    topic: state.topic,
    grid: state.grid && [...state.grid],
    me: card(state, own(state.imposters, playerId)),
    peeked: [...state.peeked],
    voted: state.players
      .map((player) => player.id)
      .filter((id) => own(state.votes, id) !== undefined),
    myVote: own(state.votes, playerId) ?? null,
    candidates: state.candidates && [...state.candidates],
    votes: settled && state.lastVotes ? { ...state.lastVotes } : null,
    accused:
      state.accused === null
        ? null
        : { id: state.accused, role: own(state.imposters, state.accused) ?? "flock" },
    options: stealing ? [...state.options] : null,
    ready: [...state.ready],
    final: isGameOver(state),
    reveal: result
      ? {
          imposters: { ...state.imposters },
          secret: state.secret,
          secretIndex: state.secretIndex,
          spyWord: state.spyWord,
          guess: state.guess,
          outcome: state.outcome ?? "void",
          gains: { ...state.gains },
        }
      : null,
  };
}

function initGame(
  players: readonly RoomPlayer[],
  config: OddWoolConfig,
  ctx: GameContext,
  history?: unknown,
): OddWoolState {
  const historyData = parseGameHistory(history);
  const deck: Deck =
    config.pack === "custom"
      ? { kind: "custom", ...parseCustomPack(config.custom) }
      : { kind: "builtin", categories: [...config.categories] };
  const setup: OddWoolState = {
    mode: config.mode,
    setup: config.imposters,
    rounds: config.rounds,
    clueMs: config.clueSeconds * 1000,
    voteMs: config.voteSeconds * 1000,
    deck,
    used: historyData.used,
    roleHistory: historyData.roleHistory,
    players: players.map((player) => ({ id: player.playerId, score: 0 })),
    round: 0,
    phase: "peek",
    endsAt: null,
    topic: "",
    grid: null,
    secret: "",
    secretIndex: null,
    spyWord: null,
    options: [],
    imposters: {},
    order: [],
    turn: 0,
    peeked: [],
    votes: {},
    candidates: null,
    lastVotes: null,
    accused: null,
    guess: null,
    outcome: null,
    gains: null,
    ready: [],
  };
  return startRound(setup, 1, ctx);
}

function publicConfig(config: OddWoolConfig): OddWoolPublicConfig {
  const pack = parseCustomPack(config.custom);
  return {
    ...config,
    custom: "",
    customSummary: { words: pack.words.length, pairs: pack.pairs.length },
  };
}

export const oddWool: GameModule<OddWoolState, OddWoolAction, OddWoolConfig, OddWoolView> = {
  id: meta.id,
  version: 2,
  minPlayers: meta.minPlayers,
  maxPlayers: meta.maxPlayers,
  configSchema,
  actionSchema,
  defaultConfig,
  startError: configError,
  publicConfig,
  initGame,
  exportHistory: (state) => ({
    roleHistory: state.roleHistory,
    used: state.used.slice(-CONTENT_HISTORY_ROUNDS),
  }),
  applyAction,
  projectStateForPlayer,
  isGameOver,
  phaseKey: (state) => `${state.round}:${state.phase}`,
  nextDeadline: (state) => state.endsAt,
  onDeadline,
  forceNextPhase,
  removePlayer,
};
