import { expect, test } from "@playwright/test";
import { RoomServerMessage } from "../packages/core/src/protocol.ts";
import { viewSchema } from "../packages/games/hidden-mole/src/protocol.ts";
import type { HiddenMoleView } from "../packages/games/hidden-mole/src/protocol.ts";
import {
  closePlayer,
  createRoom,
  expectNoOverflow,
  joinByCode,
  newPlayer,
  smallTargets,
} from "./helpers.ts";
import type { Player } from "./helpers.ts";

test.describe.configure({ mode: "serial" });

function latest(players: readonly string[]) {
  for (let index = players.length - 1; index >= 0; index--) {
    const raw = players[index];
    if (!raw) continue;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      continue;
    }
    const message = RoomServerMessage.safeParse(value);
    if (!message.success || message.data.type !== "STATE_SNAPSHOT") continue;
    if (message.data.game?.id !== "hidden-mole") continue;
    const view = viewSchema.safeParse(message.data.game.view);
    if (view.success) return { selfId: message.data.selfId, view: view.data };
  }
  return undefined;
}

type Projection = { selfId: string; view: HiddenMoleView };

function projections(frames: readonly string[]): Projection[] {
  const found: Projection[] = [];
  for (const frame of frames) {
    let value: unknown;
    try {
      value = JSON.parse(frame);
    } catch {
      continue;
    }
    const message = RoomServerMessage.safeParse(value);
    if (!message.success || message.data.type !== "STATE_SNAPSHOT") continue;
    if (message.data.game?.id !== "hidden-mole") continue;
    const view = viewSchema.safeParse(message.data.game.view);
    if (view.success) found.push({ selfId: message.data.selfId, view: view.data });
  }
  return found;
}

async function waitForPhase(players: readonly Player[], phase: HiddenMoleView["phase"]) {
  await expect
    .poll(() => players.every((player) => latest(player.frames)?.view.phase === phase))
    .toBe(true);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
]) {
  test(`Hidden Mole completes a private round at ${viewport.width}x${viewport.height}`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const players: Player[] = [];
    try {
      for (let index = 0; index < 5; index++) {
        const player = await newPlayer(browser);
        await player.page.setViewportSize(viewport);
        await player.page.emulateMedia({
          reducedMotion: viewport.width === 390 ? "no-preference" : "reduce",
        });
        players.push(player);
      }
      const host = players[0];
      if (!host) throw new Error("Host page is missing");
      const code = await createRoom(host, "Asha");
      for (let index = 1; index < players.length; index++) {
        const guest = players[index];
        if (!guest) throw new Error("Guest page is missing");
        await joinByCode(guest, `Guest ${index}`, code);
      }

      await host.page.getByRole("button", { name: /Hidden Mole/ }).click();
      await expect(host.page.getByTestId("hidden-mole-lobby-art")).toBeVisible();
      await host.page.getByRole("button", { name: "How to play · Settings" }).click();
      await expect(host.page.getByLabel("Secret pack")).toHaveValue("mixed");
      await expect(host.page.getByRole("button", { name: /Add Follower/ })).toBeDisabled();
      await host.page.getByRole("button", { name: "Close hidden mole" }).click();
      await host.page.getByRole("button", { name: "Start", exact: true }).click();
      await waitForPhase(players, "role_peek");

      for (const player of players) {
        await expectNoOverflow(player.page);
        expect(await smallTargets(player.page)).toEqual([]);
      }
      const roleViews = players.map((player) => latest(player.frames));
      if (roleViews.some((projection) => projection === undefined))
        throw new Error("Initial projections were missing");
      const master = roleViews.find((projection) => projection?.view.me.role === "master");
      const mole = roleViews.find((projection) => projection?.view.me.role === "mole");
      if (!master || !mole) throw new Error("Master or Mole projection was missing");
      expect(master.view.me.secret).toEqual(expect.any(String));
      expect(mole.view.me.secret).toBe(master.view.me.secret);
      for (const projection of roleViews) {
        if (!projection) continue;
        if (projection.view.me.role === "citizen") {
          expect(projection.view.me.secret).toBeNull();
          expect(projection.view.me.knownMoleId).toBeNull();
        }
        expect(Object.hasOwn(projection.view, "masterId")).toBe(false);
        expect(Object.hasOwn(projection.view, "moleId")).toBe(false);
      }
      for (const captured of players.flatMap((player) => projections(player.frames))) {
        expect(captured.view.result).toBeNull();
        if (captured.view.me.role === "citizen") expect(captured.view.me.secret).toBeNull();
      }

      for (const player of players) {
        const card = player.page.getByRole("button", { name: "Hold for your role" });
        await card.hover();
        await player.page.mouse.down();
        await expect(player.page.getByRole("button", { name: "Release to hide" })).toBeVisible();
        await expect(player.page.getByTestId("hidden-mole-role-card")).toBeVisible();
        await player.page.mouse.up();
      }
      await waitForPhase(players, "question_phase");
      for (const player of players) {
        await expectNoOverflow(player.page);
        expect(await smallTargets(player.page)).toEqual([]);
      }

      const masterIndex = roleViews.findIndex((projection) => projection?.selfId === master.selfId);
      const masterPlayer = players[masterIndex];
      if (!masterPlayer) throw new Error("Master page was missing");
      const askerProjection = roleViews.find((projection) => projection?.selfId !== master.selfId);
      const askerPageIndex = roleViews.findIndex(
        (projection) => projection?.selfId === askerProjection?.selfId,
      );
      const askerName = askerPageIndex === 0 ? "Asha" : `Guest ${askerPageIndex}`;
      await masterPlayer.page.getByRole("button", { name: new RegExp(`^${askerName} ·`) }).click();
      await masterPlayer.page.getByRole("button", { name: "Yes", exact: true }).click();
      await expect.poll(() => latest(masterPlayer.frames)?.view.questionSeq).toBe(1);
      await expect(masterPlayer.page.getByRole("list", { name: "Question answers" })).toContainText(
        askerName,
      );

      await masterPlayer.page.waitForTimeout(4_000);
      await masterPlayer.page.getByRole("button", { name: "Word guessed" }).click();
      const guesserIndex = roleViews.findIndex(
        (projection) => projection?.selfId !== master.selfId,
      );
      const guesserName = guesserIndex === 0 ? "Asha" : `Guest ${guesserIndex}`;
      await masterPlayer.page.getByRole("button", { name: guesserName, exact: true }).click();
      await waitForPhase(players, "accusation_vote");

      const names = new Map(
        roleViews.map((projection, index) => [
          projection?.selfId ?? "",
          index === 0 ? "Asha" : `Guest ${index}`,
        ]),
      );
      const citizenTarget =
        roleViews.find(
          (projection) =>
            projection?.selfId !== master.selfId && projection?.selfId !== mole.selfId,
        )?.selfId ?? "";
      await Promise.all(
        players.map(async (player) => {
          const timer = player.page.locator(".mole-flip-timer");
          await expect(timer).toHaveAttribute("data-urgent", "true");
          await expect(timer).toHaveCSS(
            "animation-name",
            viewport.width === 390 ? "mole-heartbeat-rim" : "none",
          );
          const projection = latest(player.frames);
          const selfId = projection?.selfId;
          if (!selfId) throw new Error("Player projection was missing");
          const targetId = selfId === mole.selfId ? citizenTarget : mole.selfId;
          const targetName = names.get(targetId);
          if (!targetName) throw new Error("Vote target name was missing");
          await player.page.getByRole("button", { name: `Accuse ${targetName}` }).click();
        }),
      );
      await waitForPhase(players, "result");
      await expect(
        host.page.getByRole("heading", { name: "The room caught the Mole." }),
      ).toBeVisible();
      for (const player of players) {
        const view = latest(player.frames)?.view;
        expect(view?.result?.secret).toBe(master.view.me.secret);
        expect(view?.result?.moleId).toBe(mole.selfId);
        await expectNoOverflow(player.page);
        expect(await smallTargets(player.page)).toEqual([]);
      }
      await host.page.getByRole("button", { name: "Play again" }).click();
      await waitForPhase(players, "role_peek");
    } finally {
      await Promise.all(players.map(closePlayer));
    }
  });
}

test("ten-player Master controls fit inside 375x667", async ({ browser }) => {
  test.setTimeout(120_000);
  const players: Player[] = [];
  try {
    for (let index = 0; index < 10; index++) {
      const player = await newPlayer(browser);
      await player.page.setViewportSize({ width: 375, height: 667 });
      await player.page.emulateMedia({ reducedMotion: "reduce" });
      players.push(player);
    }
    const host = players[0];
    if (!host) throw new Error("Host page is missing");
    const code = await createRoom(host, "Asha");
    for (let index = 1; index < players.length; index++) {
      const guest = players[index];
      if (!guest) throw new Error("Guest page is missing");
      await joinByCode(guest, `Guest ${index}`, code);
    }
    await host.page.getByRole("button", { name: /Hidden Mole/ }).click();
    await host.page.getByRole("button", { name: "Start", exact: true }).click();
    await waitForPhase(players, "role_peek");
    for (const player of players) {
      const card = player.page.getByRole("button", { name: "Hold for your role" });
      await card.hover();
      await player.page.mouse.down();
      await player.page.mouse.up();
    }
    await waitForPhase(players, "question_phase");
    const masterIndex = players.findIndex(
      (player) => latest(player.frames)?.view.me.role === "master",
    );
    const master = players[masterIndex];
    if (!master) throw new Error("Master page is missing");
    const content = master.page.getByTestId("hidden-mole-content");
    await expect(content.getByRole("button", { name: /^(Asha|Guest \d+) · 0$/ })).toHaveCount(9);
    const overflow = await content.evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoOverflow(master.page);
    expect(await smallTargets(master.page)).toEqual([]);
  } finally {
    await Promise.all(players.map(closePlayer));
  }
});
