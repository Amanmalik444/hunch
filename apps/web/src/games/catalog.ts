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

export interface RoadmapGame {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly status: "live" | "upcoming";
  readonly players: string;
  readonly minutes?: string;
  readonly art?: string;
  readonly accent: string;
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

export const roadmap: readonly RoadmapGame[] = [
  {
    id: oddWoolMeta.id,
    name: oddWoolMeta.name,
    tagline: oddWoolMeta.tagline,
    status: "live",
    players: "3–12",
    minutes: "10–25 min",
    art: oddWoolLobbyArt,
    accent: "border-wool-gold/60 bg-wool-gold/10",
  },
  {
    id: hiddenMoleMeta.id,
    name: hiddenMoleMeta.name,
    tagline: hiddenMoleMeta.tagline,
    status: "live",
    players: "4–10",
    minutes: "8–15 min",
    art: hiddenMoleLobbyArt,
    accent: "border-mole-crimson/60 bg-mole-crimson/10",
  },
  {
    id: "zero-to-hundred",
    name: "Zero to Hundred",
    tagline: "Secret numbers. One shared scale.",
    status: "upcoming",
    players: "2–10+",
    accent: "border-order-cyan/50 bg-order-cyan/10",
  },
  {
    id: "crownfall",
    name: "Crownfall",
    tagline: "Five missions. One hidden court.",
    status: "upcoming",
    players: "5–10",
    accent: "border-crown-indigo/50 bg-crown-indigo/10",
  },
  {
    id: "mind-dial",
    name: "Mind Dial",
    tagline: "Find the target between opposites.",
    status: "upcoming",
    players: "4–10+",
    accent: "border-dial-teal/50 bg-dial-teal/10",
  },
  {
    id: "bluff-stack",
    name: "Bluff Stack",
    tagline: "Stack flowers. Hide the skulls.",
    status: "upcoming",
    players: "3–8",
    accent: "border-dial-orange/50 bg-dial-orange/10",
  },
  {
    id: "dawn-patrol",
    name: "Dawn Patrol",
    tagline: "One night. Everyone changed.",
    status: "upcoming",
    players: "5–10",
    accent: "border-crown-gold/50 bg-crown-gold/10",
  },
  {
    id: "court-of-lies",
    name: "Court of Lies",
    tagline: "Claim the role. Challenge the lie.",
    status: "upcoming",
    players: "3–10",
    accent: "border-crown-crimson/50 bg-crown-crimson/10",
  },
  {
    id: "shadow-senate",
    name: "Shadow Senate",
    tagline: "Policies pass. Trust does not.",
    status: "upcoming",
    players: "5–10",
    accent: "border-order-violet/50 bg-order-violet/10",
  },
];

export function findGame(id: string | null): ClientGame | undefined {
  return catalog.find((game) => game.meta.id === id);
}
