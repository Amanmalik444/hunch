import type { z } from "zod";
import type { Rng } from "./random.ts";

export interface RoomPlayer {
  readonly playerId: string;
  readonly nickname: string;
  readonly avatarSeed: string;
}

/** Display data shared by the server registry and the client catalog. */
export interface GameMeta {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  /** Typical length of one game in minutes. */
  readonly minutes: readonly [min: number, max: number];
}

export interface GameContext {
  readonly nowMs: number;
  readonly rng: Rng;
}

export type ActionResult<State> = { ok: true; state: State } | { ok: false; reason: string };

/**
 * Pure, deterministic game engine. States must be JSON-serializable because rooms persist them.
 * Returning the same state for a no-op action (e.g. a duplicate tap) lets the room skip a broadcast.
 */
export interface GameModule<State, Action, Config, View> {
  readonly id: string;
  /** Bump when the persisted state shape changes; rooms holding an older state return to the lobby. */
  readonly version: number;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly configSchema: z.ZodType<Config>;
  readonly actionSchema: z.ZodType<Action>;
  defaultConfig(playerCount: number): Config;
  /** Extra start validation, such as too few custom words for the player count. */
  startError?(playerCount: number, config: Config): string | null;
  /** The config shown to players other than the host, e.g. without a custom word pack. */
  publicConfig?(config: Config): unknown;
  initGame(
    players: readonly RoomPlayer[],
    config: Config,
    ctx: GameContext,
    history?: unknown,
  ): State;
  /** Private, bounded game-specific history carried across games in the same room. */
  exportHistory?(state: State): unknown;
  applyAction(
    state: State,
    playerId: string,
    action: Action,
    ctx: GameContext,
  ): ActionResult<State>;
  projectStateForPlayer(state: State, playerId: string): View;
  isGameOver(state: State): boolean;
  /**
   * Public label for the current phase, such as `2:vote`. A host skip carries the label it saw,
   * so a skip that races a timer never advances twice. Must not reveal anything secret.
   */
  phaseKey(state: State): string;
  /** Server epoch ms at which `onDeadline` must run, or `null` when no timer is pending. */
  nextDeadline(state: State): number | null;
  onDeadline(state: State, ctx: GameContext): State;
  /** Host escape hatch for a stuck phase. */
  forceNextPhase(state: State, ctx: GameContext): State;
  /** Removes a kicked or departed player; `null` ends the game and returns the room to the lobby. */
  removePlayer?(state: State, playerId: string, ctx: GameContext): State | null;
}
