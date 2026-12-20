import { CloseCode, MAX_MESSAGE_LENGTH } from "@mwp/core";
import type { RoomState } from "@mwp/core";
import {
  abortAllDurableObjects,
  evictDurableObject,
  runDurableObjectAlarm,
  runInDurableObject,
} from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ROOM_KEY, UNKNOWN_ROOM_CLOSE_MS } from "../src/room-server.ts";
import type { RoomServer } from "../src/room-server.ts";
import { ORIGIN, connect, createRoom, seat, session } from "./helpers.ts";

const stubFor = (code: string) => env.RoomServer.getByName(code);

async function editRoom(code: string, edit: (room: RoomState) => RoomState): Promise<void> {
  await runInDurableObject(stubFor(code), (_: RoomServer, state) => {
    const room = state.storage.kv.get<RoomState>(ROOM_KEY);
    if (!room) throw new Error("Room missing");
    state.storage.kv.put(ROOM_KEY, edit(room));
  });
}

describe("worker routes", () => {
  it("serves /api/health", async () => {
    const res = await exports.default.fetch(`${ORIGIN}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
  });

  it("creates rooms only from a valid profile", async () => {
    const code = await createRoom(session("Asha"));
    expect(code).toMatch(/^[A-HJKMNP-Z]{4}$/);
    for (const body of ["nope", JSON.stringify({ nickname: "x" })]) {
      const res = await exports.default.fetch(`${ORIGIN}/api/rooms`, { method: "POST", body });
      expect(res.status).toBe(400);
    }
    expect((await exports.default.fetch(`${ORIGIN}/api/rooms`)).status).toBe(404);
  });

  it("rejects oversized and cross-origin room creation", async () => {
    const creator = session("Asha");
    const invalidOrigin = await exports.default.fetch(`${ORIGIN}/api/rooms`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://evil.example",
        "cf-connecting-ip": crypto.randomUUID(),
      },
      body: JSON.stringify(creator),
    });
    expect(invalidOrigin.status).toBe(403);

    const oversized = await exports.default.fetch(`${ORIGIN}/api/rooms`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": String(5_000),
        "cf-connecting-ip": crypto.randomUUID(),
      },
      body: "x".repeat(5_000),
    });
    expect(oversized.status).toBe(413);
  });

  it("rate limits repeated room creation attempts from one IP", async () => {
    const ip = crypto.randomUUID();
    const responses = [];
    for (let attempt = 0; attempt < 7; attempt++) {
      const profile = session(`Host ${attempt}`);
      responses.push(
        await exports.default.fetch(`${ORIGIN}/api/rooms`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "cf-connecting-ip": ip,
          },
          body: JSON.stringify(profile),
        }),
      );
    }
    expect(responses.slice(0, 6).map((response) => response.status)).toEqual([
      201, 201, 201, 201, 201, 201,
    ]);
    expect(responses[6]?.status).toBe(429);
    expect(Number(responses[6]?.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("returns a safe public status for a known room code", async () => {
    const host = session("Asha");
    const code = await createRoom(host);
    const response = await exports.default.fetch(`${ORIGIN}/api/rooms/${code}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      code,
      hostName: "Asha",
      playerCount: 1,
      connectedCount: 0,
    });
    expect((await exports.default.fetch(`${ORIGIN}/api/rooms/ZZZZ`)).status).toBe(404);
  });

  it("routes only valid room codes, and only as WebSocket upgrades", async () => {
    const upgrade = { headers: { Upgrade: "websocket" } };
    for (const path of [
      "room-server/abcd",
      "room-server/ABCDE",
      "room-server/AB1D",
      "other/ABCD",
    ]) {
      const res = await exports.default.fetch(`${ORIGIN}/parties/${path}`, upgrade);
      expect(res.status).toBe(404);
    }
    const plain = await exports.default.fetch(`${ORIGIN}/parties/room-server/ABCD`);
    expect(plain.status).toBe(426);
    expect((await exports.default.fetch(`${ORIGIN}/api/nope`)).status).toBe(404);
  });

  it("closes sockets for rooms that were never created", async () => {
    const staleCode = "ZZZW";
    await runInDurableObject(stubFor(staleCode), (_: RoomServer, state) => {
      state.storage.kv.put("stale", { value: true });
    });
    const speaking = await connect("ZZZZ");
    const sentAt = Date.now();
    speaking.send({ type: "PING", sentAt });
    expect(await speaking.closeCode()).toBe(CloseCode.roomGone);
    expect(Date.now() - sentAt).toBeLessThan(UNKNOWN_ROOM_CLOSE_MS);

    const silent = await connect("ZZZY");
    expect(await runDurableObjectAlarm(stubFor("ZZZY"))).toBe(true);
    expect(await silent.closeCode()).toBe(CloseCode.roomGone);
    const stale = await connect(staleCode);
    expect(await stale.closeCode()).toBe(CloseCode.roomGone);
    const cleared = await runInDurableObject(stubFor(staleCode), (_: RoomServer, state) =>
      state.storage.kv.get("stale"),
    );
    expect(cleared).toBeUndefined();
  });
});

describe("RoomServer", () => {
  it("arms an alarm when a room is created", async () => {
    const code = await createRoom(session("Asha"));
    const alarm = await runInDurableObject(stubFor(code), (_: RoomServer, state) =>
      state.storage.getAlarm(),
    );
    expect(alarm).toBeGreaterThan(Date.now());
  });

  it("seats the creator by reclaim and guests by join with per-player snapshots", async () => {
    const host = session("Asha");
    const guest = session("Bilal");
    const code = await createRoom(host);
    const hostSocket = await seat(code, host, true);
    const guestSocket = await seat(code, guest);
    const seen = await hostSocket.next("STATE_SNAPSHOT", (s) => s.players.length === 2);
    expect(seen.selfId).toBe(host.playerId);
    expect(seen.hostId).toBe(host.playerId);
    expect(seen.players.map((p) => p.connected)).toEqual([true, true]);
    expect(JSON.stringify(seen)).not.toContain("sessionToken");
    hostSocket.close();
    guestSocket.close();
  });

  it("answers JSON PING and raw heartbeat pings", async () => {
    const host = session("Asha");
    const code = await createRoom(host);
    const socket = await seat(code, host, true);
    socket.send({ type: "PING", sentAt: 42 });
    const pong = await socket.next("PONG");
    expect(pong.sentAt).toBe(42);
    expect(pong.serverTime).toEqual(expect.any(Number));
    socket.send("ping");
    expect((await socket.next("RAW")).data).toBe("pong");
    socket.close();
  });

  it("rejects malformed, oversized and unauthorised messages without closing", async () => {
    const host = session("Asha");
    const code = await createRoom(host);
    const socket = await connect(code);
    const bad = ["not json", JSON.stringify({ type: "HACK" }), "x".repeat(MAX_MESSAGE_LENGTH + 1)];
    for (const message of bad) {
      socket.send(message);
      expect((await socket.next("ERROR")).reason).toBe("invalid_message");
    }
    socket.send({ type: "SET_READY", ready: true });
    expect((await socket.next("ERROR")).reason).toBe("not_joined");
    socket.send({
      type: "RECLAIM_SEAT",
      playerId: host.playerId,
      sessionToken: crypto.randomUUID(),
      tab: { id: crypto.randomUUID(), attempt: 1 },
    });
    expect((await socket.next("ERROR")).reason).toBe("invalid_session");
    socket.send({ type: "PING", sentAt: 1 });
    await socket.next("PONG");
    socket.close();
  });

  it("replaces a duplicate socket for the same seat", async () => {
    const host = session("Asha");
    const code = await createRoom(host);
    const first = await seat(code, host, true);
    const second = await seat(code, host, true);
    expect(await first.closeCode()).toBe(CloseCode.replaced);
    second.send({ type: "SET_READY", ready: true });
    const snapshot = await second.next("STATE_SNAPSHOT", (s) => s.players[0]?.ready === true);
    expect(snapshot.players).toHaveLength(1);
    second.close();
  });

  it("closes kicked and departing players with their own codes", async () => {
    const host = session("Asha");
    const kicked = session("Bilal");
    const leaver = session("Chitra");
    const code = await createRoom(host);
    const hostSocket = await seat(code, host, true);
    const kickedSocket = await seat(code, kicked);
    const leaverSocket = await seat(code, leaver);
    hostSocket.send({
      type: "HOST_COMMAND",
      action: { command: "KICK_PLAYER", playerId: kicked.playerId },
    });
    expect(await kickedSocket.closeCode()).toBe(CloseCode.kicked);
    const afterKick = await hostSocket.next("STATE_SNAPSHOT", (s) => s.notice?.kind === "kicked");
    expect(afterKick.players.map((p) => p.playerId)).toEqual([host.playerId, leaver.playerId]);
    leaverSocket.send({ type: "LEAVE_ROOM" });
    expect(await leaverSocket.closeCode()).toBe(CloseCode.left);
    await hostSocket.next("STATE_SNAPSHOT", (s) => s.players.length === 1);
    hostSocket.close();
  });

  it("keeps seat bindings across hibernation", async () => {
    const host = session("Asha");
    const guest = session("Bilal");
    const code = await createRoom(host);
    const hostSocket = await seat(code, host, true);
    const guestSocket = await seat(code, guest);
    await evictDurableObject(stubFor(code));
    guestSocket.send({ type: "SET_READY", ready: true });
    const synced = await hostSocket.next("STATE_SNAPSHOT", (s) => s.players[1]?.ready === true);
    expect(synced.players.map((p) => p.connected)).toEqual([true, true]);
    guestSocket.send({ type: "SYNC_REQUEST" });
    expect((await guestSocket.next("STATE_SNAPSHOT")).selfId).toBe(guest.playerId);
    hostSocket.close();
    guestSocket.close();
  });

  it("restores seats from storage after a crash", async () => {
    const host = session("Asha");
    const guest = session("Bilal");
    const code = await createRoom(host);
    const hostSocket = await seat(code, host, true);
    await seat(code, guest);
    await abortAllDurableObjects();
    await hostSocket.closed;
    const back = await seat(code, guest, true);
    back.send({ type: "SYNC_REQUEST" });
    const synced = await back.next("STATE_SNAPSHOT");
    expect(synced.players.map((p) => p.nickname)).toEqual(["Asha", "Bilal"]);
    expect(synced.hostId).toBe(host.playerId);
    back.close();
  });

  it("moves host to an online player after the grace period", async () => {
    const host = session("Asha");
    const guest = session("Bilal");
    const code = await createRoom(host);
    const hostSocket = await seat(code, host, true);
    const guestSocket = await seat(code, guest);
    hostSocket.close();
    await guestSocket.next("STATE_SNAPSHOT", (s) => s.players[0]?.connected === false);
    await editRoom(code, (room) => ({ ...room, hostAwaySince: Date.now() - 60_000 }));
    expect(await runDurableObjectAlarm(stubFor(code))).toBe(true);
    const moved = await guestSocket.next("STATE_SNAPSHOT", (s) => s.hostId === guest.playerId);
    expect(moved.notice).toMatchObject({ kind: "host_moved", name: "Bilal" });
    guestSocket.close();
  });

  it("closes sockets that stop answering heartbeats", async () => {
    const host = session("Asha");
    const guest = session("Bilal");
    const code = await createRoom(host);
    const alive = await seat(code, host, true);
    const silent = await seat(code, guest);
    alive.send("ping");
    await alive.next("RAW");
    await runInDurableObject(stubFor(code), (instance: RoomServer) => {
      for (const conn of instance.getConnections()) {
        const { sid } = z.object({ sid: z.string() }).parse(conn.state);
        conn.setState({ sid, at: 0 });
      }
    });
    expect(await runDurableObjectAlarm(stubFor(code))).toBe(true);
    expect(await silent.closeCode()).toBe(CloseCode.heartbeat);
    const left = await alive.next("STATE_SNAPSHOT", (s) => s.players[1]?.connected === false);
    expect(left.players[0]?.connected).toBe(true);
    alive.close();
  });

  it("expires inactive rooms and deletes their storage", async () => {
    const host = session("Asha");
    const code = await createRoom(host);
    const socket = await seat(code, host, true);
    await editRoom(code, (room) => ({ ...room, activeAt: Date.now() - 7 * 60 * 60_000 }));
    expect(await runDurableObjectAlarm(stubFor(code))).toBe(true);
    expect(await socket.closeCode()).toBe(CloseCode.roomGone);
    const stored = await runInDurableObject(stubFor(code), (_: RoomServer, state) =>
      state.storage.kv.get(ROOM_KEY),
    );
    expect(stored).toBeUndefined();
    expect(await (await connect(code)).closeCode()).toBe(CloseCode.roomGone);
  });
});
