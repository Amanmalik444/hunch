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
