import { expect, test } from "@playwright/test";
import { RoomServerMessage } from "../packages/core/src/protocol.ts";
import { configSchema, viewSchema } from "../packages/games/odd-wool/src/protocol.ts";
import type { OddWoolConfig, OddWoolView } from "../packages/games/odd-wool/src/protocol.ts";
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

type Projection = { selfId: string; view: OddWoolView };

function configs(frames: readonly string[]): OddWoolConfig[] {
  const found: OddWoolConfig[] = [];
  for (const frame of frames) {
    let value: unknown;
    try {
      value = JSON.parse(frame);
    } catch {
      continue;
    }
    const message = RoomServerMessage.safeParse(value);
    if (!message.success || message.data.type !== "STATE_SNAPSHOT") continue;
    if (message.data.selectedGameId !== "odd-wool") continue;
    const config = configSchema.safeParse(message.data.config);
    if (config.success) found.push(config.data);
  }
  return found;
}

function latestConfig(player: Player): OddWoolConfig | undefined {
  return configs(player.frames).at(-1);
}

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
    const game = message.data.game;
    if (!game || game.id !== "odd-wool") continue;
    const view = viewSchema.safeParse(game.view);
    if (view.success) found.push({ selfId: message.data.selfId, view: view.data });
  }
  return found;
}

function latest(player: Player): Projection | undefined {
  return projections(player.frames).at(-1);
}

async function waitForPeek(players: readonly Player[]): Promise<void> {
  await Promise.all(
    players.map((player) =>
      expect(player.page.getByRole("heading", { name: "Secret peek" })).toBeVisible(),
    ),
  );
  await expect
    .poll(() => players.every((player) => latest(player)?.view.phase === "peek"))
    .toBe(true);
}

async function inspectCard(player: Player, name = "Hold to peek"): Promise<void> {
  const card = player.page.getByRole("button", { name });
  await card.hover();
  await player.page.mouse.down();
  await expect(player.page.getByRole("button", { name: "Release to hide" })).toBeVisible();
}

async function releaseCard(player: Player): Promise<void> {
  await player.page.mouse.up();
}

function passClue(player: Player) {
  return player.page.getByRole("button", { name: /^(Pass the clue|Finish clues)$/ });
}

async function clueActor(
  players: readonly Player[],
  speakerId: string,
  turn: number,
): Promise<Player> {
  const actor = players.find((player) => latest(player)?.selfId === speakerId);
  if (!actor) throw new Error("Clue speaker page was missing");
  await expect
    .poll(() => latest(actor)?.view.phase === "clues" && latest(actor)?.view.turn === turn)
    .toBe(true);
  await expect(passClue(actor)).toBeInViewport();
  return actor;
}

async function finishVote(players: readonly Player[]): Promise<void> {
  if (players.length !== 5) throw new Error("Expected five players in the game");
  const names = players.map((_, index) => (index === 0 ? "Asha" : `Guest ${index}`));
  const hostName = names[0];
  const targetName = names[1];
  if (!hostName || !targetName) throw new Error("Player names were missing");
  for (let index = 0; index < players.length; index++) {
    const voter = players[index];
    if (!voter) throw new Error("A player seat was missing");
    const choice = index === 1 ? hostName : targetName;
    await voter.page.getByRole("button", { name: `Vote for ${choice}` }).click();
  }
}

async function finishWrongPick(players: readonly Player[]): Promise<void> {
  const target = players.map(latest).find((projection) => projection?.view.me.role === "flock");
  if (!target) throw new Error("A Flock target was missing");
  const other = players.map(latest).find((projection) => projection?.selfId !== target.selfId);
  if (!other) throw new Error("An alternate vote target was missing");
  const names = new Map(
    players.map((player, index) => [
      latest(player)?.selfId ?? "",
      index === 0 ? "Asha" : `Guest ${index}`,
    ]),
  );
  for (const player of players) {
    const selfId = latest(player)?.selfId;
    if (!selfId) throw new Error("A player ID was missing");
    const targetId = selfId === target.selfId ? other.selfId : target.selfId;
    const targetName = names.get(targetId);
    if (!targetName) throw new Error("A vote target name was missing");
    await player.page.getByRole("button", { name: `Vote for ${targetName}` }).click();
  }
}

for (const mode of ["grid", "close", "blind"] as const) {
  test(`five players finish a ${mode} round, reveal scores, and play again`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const players: Player[] = [];
    try {
      for (let index = 0; index < 5; index++) {
        const player = await newPlayer(browser);
        await player.page.setViewportSize({ width: 390, height: 844 });
        players.push(player);
      }
      const host = players[0];
      if (!host) throw new Error("Host page is missing");
      if (mode === "close") {
        await host.page.emulateMedia({ reducedMotion: "no-preference" });
        await players[1]?.page.emulateMedia({ reducedMotion: "reduce" });
        await host.page.addInitScript(() => {
          Reflect.set(window, "__playedFrequencies", []);
          const start: unknown = Reflect.get(OscillatorNode.prototype, "start");
          if (typeof start !== "function") throw new Error("Missing oscillator start");
          OscillatorNode.prototype.start = function (...args) {
            const frequencies: unknown = Reflect.get(window, "__playedFrequencies");
            if (Array.isArray(frequencies)) frequencies.push(this.frequency.value);
            Reflect.apply(start, this, args);
          };
        });
      }
      const code = await createRoom(host, "Asha");
      for (let index = 1; index < players.length; index++) {
        const player = players[index];
        if (!player) throw new Error("Guest page is missing");
        await joinByCode(player, `Guest ${index}`, code);
      }

      await host.page.getByRole("button", { name: /Odd Wool/ }).click();
      await expect(host.page.getByTestId("odd-wool-lobby-art")).toBeVisible();
      await host.page.getByRole("button", { name: "How to play · Settings" }).click();
      await host.page.getByLabel("Mode").selectOption(mode);
      await expect(host.page.getByLabel("Mode")).toHaveValue(mode);
      await host.page.getByLabel("Rounds").selectOption("1");
      await expect(host.page.getByLabel("Rounds")).toHaveValue("1");
      await host.page.getByLabel("Clue sec").selectOption("15");
      await expect(host.page.getByLabel("Clue sec")).toHaveValue("15");
      await host.page.getByRole("button", { name: "Close odd wool" }).click();
      await expect
        .poll(() =>
          players.every((player) => {
            const config = latestConfig(player);
            return config?.mode === mode && config.rounds === 1 && config.clueSeconds === 15;
          }),
        )
        .toBe(true);
      await host.page.getByRole("button", { name: "Start", exact: true }).click();
      await waitForPeek(players);

      const initial = players.map(latest);
      expect(initial.every((projection) => projection?.view.mode === mode)).toBe(true);
      const beforeReveal = players.flatMap((player) =>
        projections(player.frames).filter((projection) => projection.view.phase !== "result"),
      );
      expect(beforeReveal.length).toBeGreaterThan(0);
      for (const projection of beforeReveal) {
        expect(projection.view.reveal).toBeNull();
        expect(Object.hasOwn(projection.view, "secret")).toBe(false);
        expect(Object.hasOwn(projection.view, "spyWord")).toBe(false);
        expect(Object.hasOwn(projection.view, "imposters")).toBe(false);
        if (mode === "close") {
          expect(projection.view.me.role).toBe("unknown");
        } else if (projection.view.me.role === "sheep") {
          expect(projection.view.me.word).toBeNull();
          expect(projection.view.me.secretIndex).toBeNull();
        }
      }

      let privatePeek: Player | undefined;
      if (mode === "close") {
        const counts = new Map<string, number>();
        for (const projection of initial) {
          const word = projection?.view.me.word;
          if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
        }
        const spyProjection = initial.find((projection) => {
          const word = projection?.view.me.word;
          return word !== null && word !== undefined && counts.get(word) === 1;
        });
        const secret = initial.find((projection) => {
          const word = projection?.view.me.word;
          return word !== null && word !== undefined && (counts.get(word) ?? 0) > 1;
        })?.view.me.word;
        if (!spyProjection || !secret || !spyProjection.view.me.word) {
          throw new Error("Could not identify the Close Words projections");
        }
        privatePeek = players.find((player) => latest(player)?.selfId === spyProjection.selfId);
        if (!privatePeek) throw new Error("Spy page was missing");
        await inspectCard(privatePeek);
        await expect(privatePeek.page.getByTestId("odd-wool-role-card")).toHaveAttribute(
          "data-role",
          "unknown",
        );
        await expect(
          privatePeek.page.getByText(spyProjection.view.me.word, { exact: true }),
        ).toBeVisible();
        const text = await privatePeek.page.locator("body").innerText();
        expect(text).not.toContain(secret);
        await releaseCard(privatePeek);
      } else {
        const sheepProjection = initial.find((projection) => projection?.view.me.role === "sheep");
        if (!sheepProjection) throw new Error("Black Sheep projection was missing");
        privatePeek = players.find((player) => latest(player)?.selfId === sheepProjection.selfId);
        if (!privatePeek) throw new Error("Black Sheep page was missing");
        expect(sheepProjection.view.me.word).toBeNull();
        expect(sheepProjection.view.me.secretIndex).toBeNull();
        await inspectCard(privatePeek);
        await expect(privatePeek.page.getByTestId("odd-wool-role-card")).toHaveAttribute(
          "data-role",
          "sheep",
        );
        await expect(privatePeek.page.getByText("Black Sheep", { exact: true })).toBeVisible();
        if (mode === "grid") {
          await expect(privatePeek.page.getByText(/Grid spot/)).toHaveCount(0);
        } else {
          const secret = initial.find((projection) => projection?.view.me.role === "flock")?.view.me
            .word;
          if (!secret) throw new Error("Flock secret was missing");
          await expect(
            privatePeek.page.getByRole("button", { name: "Release to hide" }),
          ).not.toContainText(secret);
        }
        await releaseCard(privatePeek);
      }

      const unchecked = players.filter((player) => player !== privatePeek);
      for (const player of unchecked) {
        if (mode === "close" && player === unchecked.at(-1)) {
          const word = latest(player)?.view.me.word;
          if (!word) throw new Error("The last player's word was missing");
          await inspectCard(player);
          await expect(player.page.getByText(word, { exact: true })).toBeInViewport();
          await expect(player.page.getByText("4/5 cards checked")).toBeVisible();
          await expect(player.page.getByRole("heading", { name: "Secret peek" })).toBeVisible();
          await releaseCard(player);
          continue;
        }
        await player.page.getByRole("button", { name: "Hold to peek" }).click();
      }
      await Promise.all(
        players.map((player) =>
          expect(player.page.getByRole("heading", { name: "Clue round" })).toBeVisible(),
        ),
      );

      const gameOrder = latest(host)?.view.order;
      if (!gameOrder) throw new Error("Clue order was missing");
      if (mode === "close") {
        const reducedPlayer = players[1];
        if (!reducedPlayer) throw new Error("Reduced-motion player was missing");
        const shine = host.page.getByTestId("speaker-shine");
        await expect(shine).toHaveCount(1);
        await expect
          .poll(async () =>
            Number(await shine.evaluate((element) => getComputedStyle(element).opacity)),
          )
          .toBeGreaterThan(0.1);
        await shine.evaluate((element) => {
          element.setAttribute("data-probe", "first-turn");
        });
        await host.page.waitForTimeout(1400);
        await expect(shine).toHaveCSS("opacity", "0", { timeout: 3000 });
        await expect(reducedPlayer.page.getByTestId("speaker-shine")).toHaveCount(0);
        await expect(reducedPlayer.page.getByTestId("speaker-name")).toHaveClass(/text-wool-gold/);
        const next = players.find((player) => latest(player)?.selfId === gameOrder[1]);
        if (!next) throw new Error("The next clue page was missing");
        const word = latest(privatePeek)?.view.me.word;
        if (!word) throw new Error("The spy's word was missing");
        await expect(
          next.page.getByRole("status").filter({ hasText: "You’re next" }),
        ).toBeVisible();
        await expect(passClue(next)).toHaveCount(0);
        await expect(privatePeek.page.getByText(word, { exact: true })).toHaveCount(0);
        await inspectCard(privatePeek, "Hold to re-peek");
        await expect(privatePeek.page.getByText(word, { exact: true })).toBeInViewport();
        await expect(privatePeek.page.getByText("Your word", { exact: true })).toBeVisible();
        await releaseCard(privatePeek);
        await expect(privatePeek.page.getByText(word, { exact: true })).toHaveCount(0);

        await privatePeek.page.reload();
        await expect(privatePeek.page.getByRole("heading", { name: "Clue round" })).toBeVisible();
        await expect(privatePeek.page.getByText(word, { exact: true })).toHaveCount(0);
        await privatePeek.page.getByRole("button", { name: "Hold to re-peek" }).press("Enter");
        await expect(privatePeek.page.getByText(word, { exact: true })).toBeVisible();
        await privatePeek.page.keyboard.press("Escape");
        await expect(privatePeek.page.getByText(word, { exact: true })).toHaveCount(0);
        if (privatePeek !== host) {
          await expect(shine).toHaveAttribute("data-probe", "first-turn");
        }
      }
      for (let turn = 0; turn < gameOrder.length; turn++) {
        const speakerId = gameOrder[turn];
        if (!speakerId) throw new Error("Clue speaker was missing from the order");
        const actor = await clueActor(players, speakerId, turn);
        await expect(actor.page.getByText("You’re up", { exact: true })).toBeVisible();
        if (mode === "close" && turn === 0) {
          await host.page.evaluate(() => {
            Reflect.set(window, "__playedFrequencies", []);
          });
        }
        await passClue(actor).click();
        await expect
          .poll(() =>
            players.some((player) => {
              const view = latest(player)?.view;
              return view?.phase === "vote" || (view?.phase === "clues" && view.turn > turn);
            }),
          )
          .toBe(true);
        if (mode === "close" && turn === 0) {
          await expect.poll(() => latest(host)?.view.turn).toBe(1);
          await expect(host.page.getByTestId("speaker-shine")).not.toHaveAttribute("data-probe");
          await expect
            .poll(() =>
              host.page.evaluate(() => {
                const frequencies: unknown = Reflect.get(window, "__playedFrequencies");
                return Array.isArray(frequencies)
                  ? frequencies.filter((value) => value === 659).length
                  : 0;
              }),
            )
            .toBe(1);
        }
      }
      await Promise.all(
        players.map((player) =>
          expect(player.page.getByRole("heading", { name: "Make your case" })).toBeVisible(),
        ),
      );

      if (mode === "grid") await finishWrongPick(players);
      else await finishVote(players);
      await expect
        .poll(() =>
          players.every((player) => {
            const phase = latest(player)?.view.phase;
            return phase === "steal" || phase === "result";
          }),
        )
        .toBe(true);
      const hostView = latest(host)?.view;
      if (hostView?.phase === "steal") {
        const accused = hostView.accused?.id;
        const accusedPlayer = players.find((player) => latest(player)?.selfId === accused);
        if (!accusedPlayer) throw new Error("The accused player was missing");
        await accusedPlayer.page
          .getByRole("button", { name: /^Guess / })
          .first()
          .click();
      }

      await Promise.all(
        players.map((player) =>
          expect(player.page.getByRole("heading", { name: "Round reveal" })).toBeVisible(),
        ),
      );
      if (mode === "grid") {
        await Promise.all(
          players.map((player) => expect(player.page.getByTestId("escaped-reveal")).toBeVisible()),
        );
      }
      await expect(
        host.page.getByRole("list", { name: "Final scores", includeHidden: true }),
      ).toBeHidden();
      await host.page.getByText("Votes & scores", { exact: true }).click();
      await expect(host.page.getByRole("list", { name: "Final scores" })).toBeVisible();
      await host.page.getByRole("button", { name: "Play again" }).click();
      await Promise.all(
        players.map((player) =>
          expect(player.page.getByRole("heading", { name: "Secret peek" })).toBeVisible(),
        ),
      );

      for (const player of players) await expectNoOverflow(player.page);
    } finally {
      await Promise.all(players.map(closePlayer));
    }
  });
}

test("guests see custom-pack counts without receiving the host's words", async ({ browser }) => {
  const host = await newPlayer(browser);
  const guest = await newPlayer(browser);
  try {
    const code = await createRoom(host, "Asha");
    await joinByCode(guest, "Bilal", code);
    await host.page.getByRole("button", { name: /Odd Wool/ }).click();
    await host.page.getByRole("button", { name: "How to play · Settings" }).click();
    await host.page.getByLabel("Mode").selectOption("close");
    await host.page.getByLabel("Word pack").selectOption("custom");
    await host.page
      .getByLabel("Paste words, one line per pair or comma-separated list")
      .fill("Chai / Filter Coffee\nMomos, Golgappe, Samosa, Jalebi, Kulfi, Rajma");
    await expect(host.page.getByText("8 words · 1 close pairs", { exact: false })).toBeVisible();

    await guest.page.getByRole("button", { name: "How to play", exact: true }).click();
    await expect(guest.page.getByText("8 words · 1 close pairs", { exact: false })).toBeVisible();
    await expect(
      guest.page.getByLabel("Paste words, one line per pair or comma-separated list"),
    ).toHaveValue("");
    await expect(guest.page.getByRole("alert")).toHaveCount(0);
    await expect(guest.page.locator("body")).not.toContainText("Filter Coffee");
  } finally {
    await Promise.all([closePlayer(host), closePlayer(guest)]);
  }
});

test("the 12-pack selector stays usable and starts a Campus round at mobile sizes", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const viewports = [
    { width: 375, height: 667 },
    { width: 390, height: 844 },
  ];
  const categories = [
    "Bollywood",
    "Music & Mehfil",
    "Campus & JMI '23",
    "Delhi to Patna",
    "Street Food",
    "Shaadi Season",
    "Desi Life",
    "Code, Fly & MBA",
    "Office Life",
    "Cities & Travel",
    "Cricket",
    "Pop Culture & Tech",
  ];
  const campusTopics = [
    "JMI Landmarks",
    "Class of 2023",
    "College Survival",
    "PG & Flat Life",
    "Campus Adda",
    "Delhi Metro Life",
    "College Fest",
    "Batch Group Chat",
  ];

  for (const viewport of viewports) {
    const players: Player[] = [];
    try {
      for (let index = 0; index < 3; index++) {
        const player = await newPlayer(browser);
        await player.page.setViewportSize(viewport);
        players.push(player);
      }
      const host = players[0];
      const guest = players[1];
      const third = players[2];
      if (!host || !guest || !third) throw new Error("Three player pages are required");
      const code = await createRoom(host, "Asha");
      await joinByCode(guest, "Bilal", code);
      await joinByCode(third, "Chitra", code);
      await host.page.getByRole("button", { name: /Odd Wool/ }).click();
      await host.page.getByRole("button", { name: "How to play · Settings" }).click();

      const selector = host.page.getByRole("group", { name: "Categories" });
      await expect(selector.getByRole("button")).toHaveCount(12);
      for (const category of categories) {
        const button = selector.getByRole("button", { name: category, exact: true });
        await expect(button).toHaveAttribute("aria-pressed", "true");
        if (category !== "Campus & JMI '23") {
          await button.click();
          await expect(button).toHaveAttribute("aria-pressed", "false");
        }
      }
      const bounds = await selector.getByRole("button").evaluateAll((buttons) =>
        buttons.map((button) => {
          const { width, height } = button.getBoundingClientRect();
          return { width, height };
        }),
      );
      expect(bounds.every(({ width, height }) => width >= 48 && height >= 48)).toBe(true);
      await expectNoOverflow(host.page);
      await host.page.getByRole("button", { name: "Close odd wool" }).click();
      await expect(host.page.getByRole("button", { name: "Start", exact: true })).toBeInViewport();
      await expect
        .poll(() =>
          players.every((player) => {
            const config = latestConfig(player);
            return config?.categories.length === 1 && config.categories[0] === "campus";
          }),
        )
        .toBe(true);

      await host.page.getByRole("button", { name: "Start", exact: true }).click();
      await waitForPeek(players);
      for (const player of players) {
        const view = latest(player)?.view;
        expect(view?.grid).toHaveLength(16);
        expect(campusTopics).toContain(view?.topic);
        await expectNoOverflow(player.page);
        expect(await smallTargets(player.page)).toEqual([]);
      }
    } finally {
      await Promise.all(players.map(closePlayer));
    }
  }
});

test("the 375x667 game view stays scroll-contained and thumb-friendly", async ({ browser }) => {
  const players: Player[] = [];
  try {
    for (let index = 0; index < 3; index++) {
      const player = await newPlayer(browser);
      await player.page.setViewportSize({ width: 375, height: 667 });
      players.push(player);
    }
    const host = players[0];
    const guest = players[1];
    const third = players[2];
    if (!host || !guest || !third) throw new Error("Three player pages are required");
    const code = await createRoom(host, "Asha");
    await joinByCode(guest, "Bilal", code);
    await joinByCode(third, "Chitra", code);
    await host.page.getByRole("button", { name: /Odd Wool/ }).click();
    await host.page.getByRole("button", { name: "How to play · Settings" }).click();
    await host.page.getByLabel("Rounds").selectOption("1");
    await expect(host.page.getByLabel("Rounds")).toHaveValue("1");
    await host.page.getByLabel("Clue sec").selectOption("15");
    await expect(host.page.getByLabel("Clue sec")).toHaveValue("15");
    await host.page.getByRole("button", { name: "Close odd wool" }).click();
    await expect
      .poll(() =>
        players.every((player) => {
          const config = latestConfig(player);
          return config?.rounds === 1 && config.clueSeconds === 15;
        }),
      )
      .toBe(true);
    await host.page.emulateMedia({ reducedMotion: "no-preference" });
    await host.page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(host.page.getByTestId("odd-wool-launch")).toBeVisible();
    await waitForPeek(players);
    await expect(host.page.getByTestId("odd-wool-launch")).toBeHidden();
    for (const player of players) {
      await expectNoOverflow(player.page);
      expect(await smallTargets(player.page)).toEqual([]);
      await expect(player.page.getByTestId("odd-wool-background")).toBeVisible();
      await expect(player.page.getByTestId("odd-wool-mascot")).toHaveAttribute(
        "data-mood",
        "peeking",
      );
      await expect(player.page.getByTestId("odd-wool-card-back")).toBeVisible();
      await player.page.getByRole("button", { name: "Hold to peek" }).click();
    }
    await Promise.all(
      players.map((player) =>
        expect(player.page.getByRole("heading", { name: "Clue round" })).toBeVisible(),
      ),
    );
    const gameOrder = latest(host)?.view.order;
    if (!gameOrder) throw new Error("Clue order was missing");
    const sheep = players.map(latest).find((projection) => projection?.view.me.role === "sheep");
    const sheepPage = players.find((player) => latest(player)?.selfId === sheep?.selfId);
    if (!sheep || !sheepPage) throw new Error("Black Sheep projection was missing");
    await inspectCard(sheepPage, "Hold to re-peek");
    await expect(sheepPage.page.getByText("Black Sheep", { exact: true })).toBeInViewport();
    await expect(sheepPage.page.getByText(/Grid spot/)).toHaveCount(0);
    await releaseCard(sheepPage);

    for (let turn = 0; turn < gameOrder.length; turn++) {
      const speakerId = gameOrder[turn];
      if (!speakerId) throw new Error("Clue speaker was missing from the order");
      const actor = await clueActor(players, speakerId, turn);
      await expectNoOverflow(actor.page);
      expect(await smallTargets(actor.page)).toEqual([]);
      await expect(actor.page.getByText("You’re up", { exact: true })).toBeInViewport();
      await expect(actor.page.getByRole("button", { name: "Hold to re-peek" })).toBeInViewport();
      await passClue(actor).click();
      await expect
        .poll(() =>
          players.some((player) => {
            const view = latest(player)?.view;
            return view?.phase === "vote" || (view?.phase === "clues" && view.turn > turn);
          }),
        )
        .toBe(true);
    }
    await Promise.all(
      players.map((player) =>
        expect(player.page.getByRole("heading", { name: "Make your case" })).toBeVisible(),
      ),
    );
    for (const player of players) {
      await expectNoOverflow(player.page);
      expect(await smallTargets(player.page)).toEqual([]);
    }

    const names = new Map([
      [latest(host)?.selfId ?? "", "Asha"],
      [latest(guest)?.selfId ?? "", "Bilal"],
      [latest(third)?.selfId ?? "", "Chitra"],
    ]);
    const hostId = latest(host)?.selfId;
    if (!hostId) throw new Error("Host player ID was missing");
    const sheepVoteTarget = hostId === sheep.selfId ? latest(guest)?.selfId : hostId;
    if (!sheepVoteTarget) throw new Error("Black Sheep vote target was missing");
    for (const player of players) {
      const selfId = latest(player)?.selfId;
      const targetId = selfId === sheep.selfId ? sheepVoteTarget : sheep.selfId;
      const targetName = names.get(targetId);
      if (!targetName) throw new Error("Vote target name was missing");
      await player.page.getByRole("button", { name: `Vote for ${targetName}` }).click();
    }
    await Promise.all(
      players.map((player) =>
        expect(player.page.getByRole("heading", { name: "Final word" })).toBeVisible(),
      ),
    );
    for (const player of players) {
      await expectNoOverflow(player.page);
      expect(await smallTargets(player.page)).toEqual([]);
    }
    const secret = players.map(latest).find((projection) => projection?.view.me.role === "flock")
      ?.view.me.word;
    if (!secret) throw new Error("Flock secret was missing");
    const fullMotion = players.find((player) => player !== sheepPage);
    if (!fullMotion) throw new Error("Full-motion player was missing");
    for (const player of players) await player.page.emulateMedia({ reducedMotion: "reduce" });
    await fullMotion.page.emulateMedia({ reducedMotion: "no-preference" });
    await sheepPage.page
      .getByRole("button", { name: /^Guess / })
      .filter({ hasNotText: secret })
      .first()
      .click();
    await Promise.all(
      players.map((player) =>
        expect(player.page.getByRole("heading", { name: "Round reveal" })).toBeVisible(),
      ),
    );
    for (const player of players) {
      const reveal = player.page.getByTestId("caught-reveal");
      await expect(reveal).toBeVisible();
      await expect(
        player.page.getByRole("heading", { name: "The Flock caught the Black Sheep." }),
      ).toBeInViewport();
      await expect(reveal.locator("[data-reveal-layer]:visible")).toHaveCount(
        player === fullMotion ? 3 : 1,
      );
      await expectNoOverflow(player.page);
      expect(await smallTargets(player.page)).toEqual([]);
    }
  } finally {
    await Promise.all(players.map(closePlayer));
  }
});
