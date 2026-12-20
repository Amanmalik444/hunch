import { createRegistry, registerGame } from "@mwp/core";
import { hiddenMole } from "@mwp/hidden-mole/engine";
import { oddWool } from "@mwp/odd-wool/engine";

export const registry = createRegistry([registerGame(oddWool), registerGame(hiddenMole)]);
