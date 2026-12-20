import { expect, test } from "@playwright/test";
import type { Browser, BrowserContext, Page, WebSocket as PageSocket } from "@playwright/test";

const contexts = new Set<BrowserContext>();
const bots = new Set<WebSocket>();

test.afterEach(async () => {
  for (const bot of bots) {
    if (bot.readyState < WebSocket.CLOSING) bot.close();
  }
  bots.clear();
  const opened = [...contexts];
  contexts.clear();
  await Promise.all(opened.map((context) => context.close()));
});

export interface Player {
  context: BrowserContext;
  page: Page;
  /** Every text frame this player's sockets received. */
  frames: string[];
}

export function recordFrames(page: Page, frames: string[], sent?: string[]): void {
  page.on("websocket", (socket: PageSocket) => {
    socket.on("framereceived", ({ payload }) => {
      if (typeof payload === "string") frames.push(payload);
    });
    socket.on("framesent", ({ payload }) => {
      if (typeof payload === "string") sent?.push(payload);
    });
  });
}

/** Opens the app and taps through the opening, which every new tab shows. */
export async function open(page: Page, path = "/"): Promise<void> {
  await page.goto(path);
  await expect(
    page.getByRole("button", { name: "Tap to dig into the Islamic Dessert 🥧" }),
  ).toBeVisible();
  await page.getByRole("region", { name: "Tap to dig into the Islamic Dessert 🥧" }).click({
    position: { x: 4, y: 4 },
  });
  await expect(
    page.getByRole("region", { name: "Tap to dig into the Islamic Dessert 🥧" }),
  ).toBeHidden();
}

export async function newPlayer(browser: Browser): Promise<Player> {
  const context = await browser.newContext();
  contexts.add(context);
  const page = await context.newPage();
  const frames: string[] = [];
  recordFrames(page, frames);
  return { context, page, frames };
}

export async function closePlayer(player: Player): Promise<void> {
  contexts.delete(player.context);
  await player.context.close();
}

export async function setName(page: Page, name: string): Promise<void> {
  await page.getByLabel("Your name").fill(name);
}

export async function chooseFirstAvatarIfRequired(page: Page): Promise<void> {
  const choose = page.getByRole("button", { name: "Choose avatar" });
  if ((await choose.count()) === 0) return;
  await choose.click();
  await page.getByRole("button", { name: "Avatar 1", exact: true }).click();
}

export async function createRoom(player: Player, name: string): Promise<string> {
  const { page } = player;
  await open(page);
  await chooseFirstAvatarIfRequired(page);
  await setName(page, name);
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByRole("heading", { name: /Players \(/ })).toBeVisible();
  return new URL(page.url()).pathname.slice(3);
}

export async function joinByCode(player: Player, name: string, code: string): Promise<void> {
  const { page } = player;
  await open(page);
  await chooseFirstAvatarIfRequired(page);
  await setName(page, name);
  await page.getByLabel("Got a room code?").fill(code);
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Players \(/ })).toBeVisible();
}

export async function expectPlayers(page: Page, count: number): Promise<void> {
  await expect(page.getByRole("heading", { name: `Players (${count})` })).toBeVisible();
}

/** Seat tokens stored in this player's browser. */
export async function storedTokens(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const tokens: string[] = [];
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith("mwp:seat:")) continue;
      const seat = JSON.parse(localStorage.getItem(key) ?? "{}") as { sessionToken?: string };
      if (seat.sessionToken) tokens.push(seat.sessionToken);
    }
    return tokens;
  });
}

export async function expectNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ x: 0, y: 0 });
}

/** Visible buttons, links and text inputs smaller than the 48px thumb target. */
export async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>(
      "button, a[href], input:not([type=hidden]), select",
    )) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || element.closest("[inert]")) continue;
      if (box.height < 47.5 || box.width < 47.5) {
        small.push(`${element.tagName} "${element.textContent.trim()}" ${box.width}x${box.height}`);
      }
    }
    return small;
  });
}

/** A headless seat over a raw socket, for filling a room without more browsers. */
export async function seatBot(baseURL: string, code: string, nickname: string) {
  const socket = new WebSocket(`${baseURL.replace(/^http/, "ws")}/parties/room-server/${code}`);
  bots.add(socket);
  socket.addEventListener("close", () => {
    bots.delete(socket);
  });
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener("open", () => {
      resolve();
    });
    socket.addEventListener("error", () => {
      reject(new Error(`Bot ${nickname} could not connect`));
    });
  });
  socket.send(
    JSON.stringify({
      type: "JOIN_ROOM",
      session: {
        nickname,
        avatarSeed: nickname,
        playerId: crypto.randomUUID(),
        sessionToken: crypto.randomUUID(),
      },
      tab: { id: crypto.randomUUID(), attempt: 1 },
    }),
  );
  return socket;
}
