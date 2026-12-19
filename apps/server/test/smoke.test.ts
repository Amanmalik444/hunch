import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://example.com";

async function openRoom(room: string): Promise<WebSocket> {
  const res = await exports.default.fetch(`${ORIGIN}/parties/room-server/${room}`, {
    headers: { Upgrade: "websocket" },
  });
  expect(res.status).toBe(101);
  const ws = res.webSocket;
  if (!ws) throw new Error("Expected a WebSocket upgrade");
  ws.accept();
  return ws;
}

function nextMessage(ws: WebSocket, type: string): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const onMessage = (event: MessageEvent) => {
      const data = JSON.parse(String(event.data)) as Record<string, unknown>;
      if (data["type"] !== type) return;
      ws.removeEventListener("message", onMessage);
      resolve(data);
    };
    ws.addEventListener("message", onMessage);
  });
}

describe("worker", () => {
  it("serves /api/health", async () => {
    const res = await exports.default.fetch(`${ORIGIN}/api/health`);
    expect(res.status).toBe(200);
    const body: unknown = await res.json();
    expect(body).toMatchObject({ ok: true, ts: expect.any(Number) as unknown });
  });

  it("returns 404 for unknown worker routes", async () => {
    const res = await exports.default.fetch(`${ORIGIN}/api/nope`);
    expect(res.status).toBe(404);
  });
});

describe("RoomServer", () => {
  it("answers PING with PONG to the sender", async () => {
    const ws = await openRoom("smoke-pong");
    const pong = nextMessage(ws, "PONG");
    ws.send(JSON.stringify({ type: "PING", sentAt: 42 }));
    await expect(pong).resolves.toMatchObject({ type: "PONG", sentAt: 42 });
    ws.close();
  });

  it("rejects malformed and oversized payloads without closing", async () => {
    const ws = await openRoom("smoke-invalid");
    for (const bad of ["not json", JSON.stringify({ type: "HACK" }), "x".repeat(2048)]) {
      const error = nextMessage(ws, "ERROR");
      ws.send(bad);
      await expect(error).resolves.toMatchObject({ reason: "invalid_message" });
    }
    const pong = nextMessage(ws, "PONG");
    ws.send(JSON.stringify({ type: "PING", sentAt: 1 }));
    await expect(pong).resolves.toMatchObject({ type: "PONG" });
    ws.close();
  });

  it("reports presence to every socket in the room", async () => {
    const first = await openRoom("smoke-presence");
    const firstSeesTwo = new Promise<void>((resolve) => {
      first.addEventListener("message", (event: MessageEvent) => {
        const data = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (data["type"] === "PRESENCE" && data["connections"] === 2) resolve();
      });
    });
    const second = await openRoom("smoke-presence");
    await firstSeesTwo;
    first.close();
    second.close();
  });
});
