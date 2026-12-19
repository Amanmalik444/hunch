import { expect, test } from "@playwright/test";
import {
  createRoom,
  expectNoOverflow,
  expectPlayers,
  newPlayer,
  open,
  seatBot,
  smallTargets,
} from "./helpers.ts";

const sizes = [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
];

for (const viewport of sizes) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("home fits without scrolling and every control is thumb-sized", async ({ page }) => {
      await open(page);
      await expectNoOverflow(page);
      expect(await smallTargets(page)).toEqual([]);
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
