import { RoomCode, RoomServerMessage } from "@mwp/core";
import type { RoomSession } from "@mwp/core";
import { exports } from "cloudflare:workers";
import { expect } from "vitest";
import { z } from "zod";

export const ORIGIN = "https://example.com";

type Frame = RoomServerMessage | { type: "RAW"; data: string };
type FrameOf<K extends Frame["type"]> = Extract<Frame, { type: K }>;

const tokens = new Set<string>();

export function session(nickname: string): RoomSession {
  const created = {
    playerId: crypto.randomUUID(),
    sessionToken: crypto.randomUUID(),
    nickname,
    avatarSeed: nickname.toLowerCase(),
  };
  tokens.add(created.sessionToken);
  return created;
}

export async function createRoom(creator: RoomSession): Promise<string> {
  const res = await exports.default.fetch(`${ORIGIN}/api/rooms`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "cf-connecting-ip": creator.playerId,
    },
    body: JSON.stringify(creator),
  });
  expect(res.status).toBe(201);
  return z.object({ code: RoomCode }).parse(await res.json()).code;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

/** A test client that records every frame and asserts none of them leak a session token. */
export class TestSocket {
  readonly frames: string[] = [];
  readonly closed: Promise<{ code: number; reason: string }>;
  private cursor = 0;

  constructor(readonly ws: WebSocket) {
    ws.addEventListener("message", (event: MessageEvent) => {
      const data = String(event.data);
      for (const token of tokens) expect(data).not.toContain(token);
      this.frames.push(data);
    });
    this.closed = new Promise((resolve) => {
      ws.addEventListener("close", (event: CloseEvent) => {
        resolve({ code: event.code, reason: event.reason });
      });
    });
  }

  send(message: unknown): void {
    this.ws.send(typeof message === "string" ? message : JSON.stringify(message));
  }

  /** Consumes frames in order until one of `type` matches `match`. */
  async next<K extends Frame["type"]>(
    type: K,
    match: (frame: FrameOf<K>) => boolean = () => true,
  ): Promise<FrameOf<K>> {
    for (let attempt = 0; attempt < 300; attempt++) {
      while (this.cursor < this.frames.length) {
        const frame = parseFrame(this.frames[this.cursor++] ?? "");
        if (isType(frame, type) && match(frame)) return frame;
      }
      await tick();
    }
    throw new Error(`Timed out waiting for ${type}`);
  }

  /** Resolves with the close code, failing if the socket stays open. */
  async closeCode(): Promise<number> {
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => {
        reject(new Error("Socket did not close"));
      }, 3000),
    );
    return (await Promise.race([this.closed, timeout])).code;
  }

  close(): void {
    this.ws.close(1000, "done");
  }
}

function isType<K extends Frame["type"]>(frame: Frame, type: K): frame is FrameOf<K> {
  return frame.type === type;
}

function parseFrame(raw: string): Frame {
  try {
    return RoomServerMessage.parse(JSON.parse(raw));
  } catch {
    return { type: "RAW", data: raw };
  }
}

export async function connect(code: string): Promise<TestSocket> {
  const res = await exports.default.fetch(`${ORIGIN}/parties/room-server/${code}`, {
    headers: { Upgrade: "websocket" },
  });
  expect(res.status).toBe(101);
  const ws = res.webSocket;
  if (!ws) throw new Error("Expected a WebSocket upgrade");
  ws.accept();
  return new TestSocket(ws);
}

/** Connects and claims a seat, returning the socket once its first snapshot arrives. */
export async function seat(code: string, player: RoomSession, creator = false) {
  const socket = await connect(code);
  // Each call is a fresh page load, so it gets its own tab id.
  const tab = { id: crypto.randomUUID(), attempt: 1 };
  socket.send(
    creator
      ? { type: "RECLAIM_SEAT", playerId: player.playerId, sessionToken: player.sessionToken, tab }
      : { type: "JOIN_ROOM", session: player, tab },
  );
  const snapshot = await socket.next("STATE_SNAPSHOT");
  expect(snapshot.selfId).toBe(player.playerId);
  return socket;
}
