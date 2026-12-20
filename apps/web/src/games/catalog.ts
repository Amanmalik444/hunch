import type { GameMeta, JsonValue, RoomSnapshot, SnapshotGame } from "@mwp/core";
import type { HostCommand } from "@mwp/core";
import { meta as oddWoolMeta } from "@mwp/odd-wool/meta";
import { meta as hiddenMoleMeta } from "@mwp/hidden-mole/meta";
import { lazy } from "react";
import type { ComponentType, LazyExoticComponent } from "react";
import { OddWoolSettings } from "./odd-wool/OddWoolSettings.tsx";
import oddWoolLobbyArt from "./odd-wool/assets/lobby/odd-wool-lobby-tile.svg?url";
import hiddenMoleLobbyArt from "./hidden-mole/assets/lobby/hidden-mole-lobby-tile.svg?url";
import { HiddenMoleSettings } from "./hidden-mole/HiddenMoleSettings.tsx";

export interface GameStageProps {
  snapshot: RoomSnapshot;
  game: SnapshotGame;
  isHost: boolean;
  clockOffsetMs: number;
  act: (action: JsonValue) => void;
  command: (command: HostCommand) => void;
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
  readonly art?: string;
  /** Short numbered rules shown in the lobby. */
  readonly howTo: readonly string[];
  readonly Stage:
    ComponentType<GameStageProps> | LazyExoticComponent<ComponentType<GameStageProps>>;
  readonly Settings?: ComponentType<GameSettingsProps>;
}

const OddWoolStage = lazy(() =>
  import("./odd-wool/OddWoolStage.tsx").then((module) => ({ default: module.OddWoolStage })),
);
const HiddenMoleStage = lazy(() =>
  import("./hidden-mole/HiddenMoleStage.tsx").then((module) => ({
    default: module.HiddenMoleStage,
  })),
);

export const catalog: readonly ClientGame[] = [
  {
    meta: oddWoolMeta,
    art: oddWoolLobbyArt,
    howTo: [
      "Hold your card privately to see your word or role.",
      "Take turns giving one spoken clue. No typing needed.",
      "Vote for the player whose clue felt off.",
      "If caught, the Black Sheep gets one chance to steal the word.",
      "Score points, then ready up for the next round.",
    ],
    Stage: OddWoolStage,
    Settings: OddWoolSettings,
  },
  {
    meta: hiddenMoleMeta,
    art: hiddenMoleLobbyArt,
    howTo: [
      "The Master sees the secret. The Mole sees it too; Citizens only see their role.",
      "Ask quick yes-or-no questions on the call.",
      "When the word is solved, the discussion timer flips to equal the guessing time.",
      "Lock one accusation. The guesser breaks a tie when their choice is tied.",
      "Catch the Mole for the room to win; a timeout means everyone loses.",
    ],
    Stage: HiddenMoleStage,
    Settings: HiddenMoleSettings,
  },
];

export function findGame(id: string | null): ClientGame | undefined {
  return catalog.find((game) => game.meta.id === id);
}
