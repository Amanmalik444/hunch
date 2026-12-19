import type { ActionResult, GameContext, GameModule, RoomPlayer } from "./game-module.ts";

export type ParseResult = { ok: true; value: unknown } | { ok: false; reason: string };

/** Shown when an action fails the game's schema, which in practice means an outdated page. */
export const INVALID_ACTION = "That didn't work. Refresh to get the latest version.";

/** A type-erased game module as stored in a room. */
export interface RegisteredGame {
  readonly id: string;
  readonly version: number;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  /** The stored config if it is still valid, otherwise the default for this player count. */
  config(stored: unknown, playerCount: number): unknown;
  parseConfig(raw: unknown): ParseResult;
  publicConfig(stored: unknown, playerCount: number): unknown;
  startError(playerCount: number, stored: unknown): string | null;
  init(
    players: readonly RoomPlayer[],
    stored: unknown,
    ctx: GameContext,
    history?: unknown,
  ): unknown;
  exportHistory(state: unknown): unknown;
  apply(state: unknown, playerId: string, raw: unknown, ctx: GameContext): ActionResult<unknown>;
  project(state: unknown, playerId: string): unknown;
  isOver(state: unknown): boolean;
  phaseKey(state: unknown): string;
  nextDeadline(state: unknown): number | null;
  onDeadline(state: unknown, ctx: GameContext): unknown;
  forceNextPhase(state: unknown, ctx: GameContext): unknown;
  removePlayer(state: unknown, playerId: string, ctx: GameContext): unknown;
}

export interface GameRegistry {
  readonly ids: readonly string[];
  get(id: string): RegisteredGame | undefined;
}

export function registerGame<S, A, C, V>(game: GameModule<S, A, C, V>): RegisteredGame {
  // Rooms only ever store states this module produced, so this is the single trusted cast.
  const typed = (state: unknown) => state as S;
  const config = (stored: unknown, playerCount: number): C => {
    const parsed = game.configSchema.safeParse(stored);
    return parsed.success ? parsed.data : game.defaultConfig(playerCount);
  };
  return {
    id: game.id,
    version: game.version,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    config,
    parseConfig(raw) {
      const parsed = game.configSchema.safeParse(raw);
      if (parsed.success) return { ok: true, value: parsed.data };
      return { ok: false, reason: parsed.error.issues[0]?.message ?? "Invalid settings" };
    },
    publicConfig(stored, playerCount) {
      const value = config(stored, playerCount);
      return game.publicConfig ? game.publicConfig(value) : value;
    },
    startError: (playerCount, stored) =>
      game.startError?.(playerCount, config(stored, playerCount)) ?? null,
    init: (players, stored, ctx, history) =>
      game.initGame(players, config(stored, players.length), ctx, history),
    exportHistory: (state) => game.exportHistory?.(typed(state)),
    apply(state, playerId, raw, ctx) {
      const action = game.actionSchema.safeParse(raw);
      if (!action.success) return { ok: false, reason: INVALID_ACTION };
      return game.applyAction(typed(state), playerId, action.data, ctx);
    },
    project: (state, playerId) => game.projectStateForPlayer(typed(state), playerId),
    isOver: (state) => game.isGameOver(typed(state)),
    phaseKey: (state) => game.phaseKey(typed(state)),
    nextDeadline: (state) => game.nextDeadline(typed(state)),
    onDeadline: (state, ctx) => game.onDeadline(typed(state), ctx),
    forceNextPhase: (state, ctx) => game.forceNextPhase(typed(state), ctx),
    removePlayer: (state, playerId, ctx) =>
      game.removePlayer ? game.removePlayer(typed(state), playerId, ctx) : null,
  };
}

export function createRegistry(games: readonly RegisteredGame[]): GameRegistry {
  const byId = new Map(games.map((game) => [game.id, game]));
  if (byId.size !== games.length) throw new Error("Duplicate game id in registry");
  return { ids: games.map((game) => game.id), get: (id) => byId.get(id) };
}
