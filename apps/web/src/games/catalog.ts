import type { GameMeta, JsonValue, RoomSnapshot, SnapshotGame } from "@mwp/core";
import type { ComponentType } from "react";

export interface GameStageProps {
  snapshot: RoomSnapshot;
  game: SnapshotGame;
  isHost: boolean;
  clockOffsetMs: number;
  act: (action: JsonValue) => void;
}

export interface GameSettingsProps {
  /** Full config for the host, the public config for everyone else. */
  config: unknown;
  isHost: boolean;
  playerCount: number;
  update: (config: JsonValue) => void;
}

export interface ClientGame {
  readonly meta: GameMeta;
  /** Short numbered rules shown in the lobby. */
  readonly howTo: readonly string[];
  readonly Stage: ComponentType<GameStageProps>;
  readonly Settings?: ComponentType<GameSettingsProps>;
}

export const catalog: readonly ClientGame[] = [];

export function findGame(id: string | null): ClientGame | undefined {
  return catalog.find((game) => game.meta.id === id);
}
