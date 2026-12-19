import { createRegistry, registerGame } from "@mwp/core";
import { oddWool } from "@mwp/odd-wool/engine";

export const registry = createRegistry([registerGame(oddWool)]);
