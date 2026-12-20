import lobbyTile from "./assets/lobby/hidden-mole-lobby-tile.svg?url";
import moleCaught from "./assets/mascot/mole-caught.svg?url";
import moleIdle from "./assets/mascot/mole-idle.svg?url";
import moleVictory from "./assets/mascot/mole-victory.svg?url";
import citizen from "./assets/roles/citizen.svg?url";
import follower from "./assets/roles/follower.svg?url";
import master from "./assets/roles/master.svg?url";
import mole from "./assets/roles/mole.svg?url";

export const visuals = {
  lobbyTile,
  roles: { master, mole, follower, citizen },
  mascot: {
    idle: moleIdle,
    caught: moleCaught,
    victory: moleVictory,
  },
} as const;
