import { expect, test } from "@playwright/test";
import {
  chooseFirstAvatarIfRequired,
  closePlayer,
  createRoom,
  expectPlayers,
  joinByCode,
  newPlayer,
  open,
  recordFrames,
  setName,
  storedTokens,
} from "./helpers.ts";

test("players create, join, ready up, reload into the same seat and leave", async ({ browser }) => {
  const asha = await newPlayer(browser);
  const devi = await newPlayer(browser);
  const code = await createRoom(asha, "Asha");
  await joinByCode(devi, "Devi", code);
  await expectPlayers(asha.page, 2);
  await expectPlayers(devi.page, 2);
  const tokens = [...(await storedTokens(asha.page)), ...(await storedTokens(devi.page))];
  expect(tokens).toHaveLength(2);

  await devi.page.getByRole("button", { name: "I'm ready" }).click();
  await expect(asha.page.getByText("1/2 ready")).toBeVisible();

  // A same-tab reload skips the opening and reclaims the seat instead of adding one.
  await devi.page.reload();
  await expect(devi.page.getByRole("button", { name: "Ready ✓" })).toBeVisible();
  await expectPlayers(devi.page, 2);
  await expectPlayers(asha.page, 2);

  await devi.page.getByRole("button", { name: "Room menu" }).click();
  await devi.page.getByRole("button", { name: "Leave room" }).click();
  await devi.page.getByRole("button", { name: "Tap again to leave" }).click();
  await expect(devi.page).toHaveURL(/\/$/);
  await expect(asha.page.getByText("Devi left")).toBeVisible();
  await expectPlayers(asha.page, 1);

  for (const frame of [...asha.frames, ...devi.frames]) {
    for (const token of tokens) expect(frame).not.toContain(token);
  }
  expect(asha.frames.some((frame) => frame.includes("STATE_SNAPSHOT"))).toBe(true);
});

test("the host can hand over, and remove a player who can then rejoin", async ({ browser }) => {
  const asha = await newPlayer(browser);
  const devi = await newPlayer(browser);
  const code = await createRoom(asha, "Asha");
  await joinByCode(devi, "Devi", code);

  await asha.page.getByRole("button", { name: "Room menu" }).click();
  const deviRow = asha.page.getByRole("listitem").filter({ hasText: "Devi" });
  await deviRow.getByRole("button", { name: "Remove" }).click();
  await deviRow.getByRole("button", { name: "Confirm" }).click();
  await expect(devi.page.getByRole("heading", { name: "The host removed you" })).toBeVisible();
  await asha.page.getByRole("button", { name: "Close host controls" }).click();
  await expect(asha.page.getByText("Devi was removed")).toBeVisible();
  await expectPlayers(asha.page, 1);

  await devi.page.getByRole("button", { name: "Join again" }).click();
  await devi.page.getByRole("button", { name: "Join room" }).click();
  await expectPlayers(devi.page, 2);
  await expectPlayers(asha.page, 2);

  await asha.page.getByRole("button", { name: "Room menu" }).click();
  await asha.page
    .getByRole("listitem")
    .filter({ hasText: "Devi" })
    .getByRole("button", { name: "Make host" })
    .click();
  await expect(devi.page.getByText("You're the host now")).toBeVisible();
  await expect(asha.page.getByText("Devi is the host now")).toBeVisible();
  await expect(asha.page.getByText("Waiting for the host…")).toBeVisible();
});

test("a second tab takes the seat over and the first can take it back", async ({ browser }) => {
  const asha = await newPlayer(browser);
  const code = await createRoom(asha, "Asha");
  const second = await asha.context.newPage();
  await open(second, `/r/${code}`);
  await expectPlayers(second, 1);
  await expect(asha.page.getByRole("heading", { name: "Open somewhere else" })).toBeVisible();

  await asha.page.getByRole("button", { name: "Use this tab" }).click();
  await expectPlayers(asha.page, 1);
  await expect(second.getByRole("heading", { name: "Open somewhere else" })).toBeVisible();
});

test("coming back online or to the foreground resyncs the table", async ({ browser }) => {
  const asha = await newPlayer(browser);
  const devi = await newPlayer(browser);
  const sent: string[] = [];
  recordFrames(devi.page, [], sent);
  const code = await createRoom(asha, "Asha");
  await joinByCode(devi, "Devi", code);

  await devi.context.setOffline(true);
  await asha.page.getByRole("button", { name: "I'm ready" }).click();
  await devi.context.setOffline(false);
  await devi.page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(devi.page.getByText("1/2 ready")).toBeVisible();

  const before = sent.filter((frame) => frame.includes("SYNC_REQUEST")).length;
  await devi.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect
    .poll(() => sent.filter((frame) => frame.includes("SYNC_REQUEST")).length)
    .toBeGreaterThan(before);
  await expect(devi.page.getByRole("status").filter({ hasText: "Reconnecting" })).toBeHidden();
});

test("a closed or unknown room says so", async ({ page }) => {
  await open(page, "/r/ZZZZ");
  await expect(page.getByRole("heading", { name: "This room has closed" })).toBeVisible();
  await page.getByRole("button", { name: "Back home" }).click();
  await chooseFirstAvatarIfRequired(page);
  await setName(page, "Asha");
  await expect(page.getByRole("button", { name: "Create a room" })).toBeVisible();
});

test("a fresh direct invite hides actions until identity is complete", async ({ browser }) => {
  const host = await newPlayer(browser);
  const guest = await newPlayer(browser);
  try {
    const code = await createRoom(host, "Asha");
    await open(guest.page, `/r/${code}`);
    await expect(guest.page.getByRole("button", { name: "Choose avatar" })).toBeVisible();
    await expect(guest.page.getByRole("button", { name: "Join room" })).toHaveCount(0);
    await expect(guest.page.getByRole("button", { name: "Back home" })).toHaveCount(0);
    await chooseFirstAvatarIfRequired(guest.page);
    await setName(guest.page, "Bilal");
    await expect(guest.page.getByRole("button", { name: "Join room" })).toBeVisible();
    await expect(guest.page.getByRole("button", { name: "Back home" })).toBeVisible();
  } finally {
    await Promise.all([closePlayer(host), closePlayer(guest)]);
  }
});

test("a retained active room offers a direct rejoin from home", async ({ browser }) => {
  const host = await newPlayer(browser);
  try {
    const code = await createRoom(host, "Asha");
    await host.page.goto("/");
    const dialog = host.page.getByRole("dialog", { name: `Room ${code} is waiting for you` });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Asha is hosting with 1 player.");
    await expect(dialog.getByRole("button", { name: "Not now" })).toBeVisible();
    await dialog.getByRole("button", { name: `Rejoin ${code}` }).click();
    await expect(host.page).toHaveURL(new RegExp(`/r/${code}$`));
    await expectPlayers(host.page, 1);
  } finally {
    await closePlayer(host);
  }
});
