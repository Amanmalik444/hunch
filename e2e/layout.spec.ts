import { expect, test } from "@playwright/test";
import {
  createRoom,
  expectNoOverflow,
  expectPlayers,
  newPlayer,
  open,
  seatBot,
  setName,
  smallTargets,
} from "./helpers.ts";

const sizes = [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
];

test("interaction sounds play once and mute silences them", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.set(window, "__audioStarts", 0);
    Reflect.set(window, "__audioFrequencies", []);
    const start: unknown = Reflect.get(OscillatorNode.prototype, "start");
    if (typeof start !== "function") throw new Error("Missing oscillator start");
    OscillatorNode.prototype.start = function (...args) {
      Reflect.set(window, "__audioStarts", Number(Reflect.get(window, "__audioStarts")) + 1);
      const frequencies: unknown = Reflect.get(window, "__audioFrequencies");
      if (Array.isArray(frequencies)) frequencies.push(this.frequency.value);
      Reflect.apply(start, this, args);
    };
  });
  const soundCount = () => page.evaluate(() => Number(Reflect.get(window, "__audioStarts")));
  const resetSoundCount = () => page.evaluate(() => Reflect.set(window, "__audioStarts", 0));

  await open(page);
  await resetSoundCount();
  await page.getByRole("button", { name: "Change avatar" }).click();
  await expect.poll(soundCount).toBe(1);
  await page.getByRole("button", { name: "Avatar 3" }).click();
  await expect.poll(soundCount).toBe(2);
  await setName(page, "Asha");
  await page.evaluate(() => {
    Reflect.set(window, "__audioFrequencies", []);
  });
  await page.getByRole("button", { name: "Create a room" }).click();
  await expectPlayers(page, 1);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const frequencies: unknown = Reflect.get(window, "__audioFrequencies");
        return Array.isArray(frequencies) && frequencies.includes(392) && frequencies.includes(523);
      }),
    )
    .toBe(true);
  await resetSoundCount();
  await page.getByRole("button", { name: "I'm ready" }).click();
  await expect.poll(soundCount).toBe(2);

  await page.getByRole("button", { name: "Sound" }).click();
  await resetSoundCount();
  await page.getByRole("button", { name: "Room menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(200);
  expect(await soundCount()).toBe(0);
});

for (const viewport of sizes) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("home fits without scrolling and every control is thumb-sized", async ({ page }) => {
      await open(page);
      await expectNoOverflow(page);
      expect(await smallTargets(page)).toEqual([]);
    });

    test("players pick a ready-made portrait that carries into the room", async ({ page }) => {
      await open(page);
      await page.getByRole("button", { name: "Change avatar" }).click();
      const sheet = page.getByRole("dialog", { name: "Pick your look" });
      await expect(sheet).toBeVisible();
      await sheet.getByRole("radio", { name: "Portraits" }).click();
      await expect(sheet.getByRole("radio", { name: "Portraits" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await expect(sheet.getByRole("listitem").locator("img")).toHaveCount(12);
      await expectNoOverflow(page);
      expect(await smallTargets(page)).toEqual([]);
      await sheet.getByRole("button", { name: "Avatar 3" }).click();
      await expect(sheet).toBeHidden();

      await setName(page, "Asha");
      await page.getByRole("button", { name: "Create a room" }).click();
      await expectPlayers(page, 1);
      const avatar = page.locator("section[aria-labelledby='players-title'] img").first();
      await expect
        .poll(async () => decodeURIComponent((await avatar.getAttribute("src")) ?? ""))
        .toContain("Lorelei");
    });

    test("a full 12-seat lobby fits without page scroll", async ({ browser, baseURL }) => {
      const host = await newPlayer(browser);
      await host.page.setViewportSize(viewport);
      const code = await createRoom(host, "Asha");
      const bots = await Promise.all(
        Array.from({ length: 11 }, (_, index) =>
          seatBot(baseURL ?? "", code, `Player ${index + 2}`),
        ),
      );
      await expectPlayers(host.page, 12);
      await expectNoOverflow(host.page);
      expect(await smallTargets(host.page)).toEqual([]);
      await host.page.getByRole("button", { name: "Room menu" }).click();
      await expect(host.page.getByRole("dialog", { name: "Host controls" })).toBeVisible();
      await expectNoOverflow(host.page);
      for (const bot of bots) bot.close();
    });
  });
}

test("the opening plays once per tab and the sound choice sticks", async ({ page, context }) => {
  await open(page);
  const sound = page.getByRole("button", { name: "Sound" });
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");

  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tap to dig into the Islamic Dessert 🥧" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sound" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  const tab = await context.newPage();
  await open(tab);
  await expect(tab.getByRole("button", { name: "Sound" })).toHaveAttribute("aria-pressed", "false");
});

test("the design kit still renders without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page, "/dev/kit");
  await expect(page.getByRole("heading", { name: "Pocket Tabletop kit" })).toBeVisible();
  const overflowX = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflowX).toBe(0);
});
