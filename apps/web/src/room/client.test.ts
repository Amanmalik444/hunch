import { CloseCode } from "@mwp/core";
import type { PlayerProfile, RoomSnapshot } from "@mwp/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HEARTBEAT_MS, LEAVE_TIMEOUT_MS, RESYNC_TIMEOUT_MS, RoomClient } from "./client.ts";
import type { SeatCredentials, SeatStore, SocketHandlers } from "./client.ts";

class FakeSocket {
  open = false;
  sent: string[] = [];
  reconnects = 0;
  closed = false;
  constructor(readonly handlers: SocketHandlers) {}
  isOpen = () => this.open;
  send = (data: string) => {
    this.sent.push(data);
  };
  reconnect = () => {
    this.reconnects++;
  };
  close = () => {
    this.closed = true;
    this.handlers.close(1000);
  };
  connect() {
    this.open = true;
    this.handlers.open();
  }
  drop(code: number) {
    this.open = false;
    this.handlers.close(code);
  }
  receive(message: unknown) {
    this.handlers.message(typeof message === "string" ? message : JSON.stringify(message));
  }
  types() {
    return this.sent.map((raw) =>
      raw === "ping" ? "ping" : (JSON.parse(raw) as { type: string }).type,
    );
  }
  last(): Record<string, unknown> {
    return JSON.parse(this.sent.at(-1) ?? "{}") as Record<string, unknown>;
  }
}

class MemoryStore implements SeatStore {
  seats = new Map<string, SeatCredentials>();
  load = (code: string) => this.seats.get(code) ?? null;
  save = (code: string, seat: SeatCredentials) => {
    this.seats.set(code, seat);
  };
  forget = (code: string) => {
    this.seats.delete(code);
  };
}

const profile = { nickname: "Asha", avatarSeed: "asha" };

function snapshot(selfId: string, revision = 1, noticeSeq?: number): RoomSnapshot {
  return {
    type: "STATE_SNAPSHOT",
    code: "ABCD",
    revision,
    selfId,
    hostId: selfId,
    players: [
      {
        playerId: selfId,
        nickname: "Asha",
        avatarSeed: "asha",
        ready: false,
        connected: true,
        inGame: false,
      },
    ],
    selectedGameId: null,
    config: null,
    game: null,
    notice:
      noticeSeq === undefined ? null : { seq: noticeSeq, kind: "left", name: "Jo", at: Date.now() },
    serverTime: Date.now(),
  };
}

function setup(
  stored?: SeatCredentials,
  reclaimAllowed = true,
  confirmedProfile: PlayerProfile | null = null,
) {
  const store = new MemoryStore();
  if (stored) store.save("ABCD", stored);
  const sockets: FakeSocket[] = [];
  const client = new RoomClient(
    "ABCD",
    (_code, handlers) => {
      const socket = new FakeSocket(handlers);
      sockets.push(socket);
      return socket;
    },
    store,
    reclaimAllowed,
    confirmedProfile,
  );
  client.start();
  const socket = sockets[0];
  if (!socket) throw new Error("No socket");
  return { client, store, socket, sockets };
}

const seated = (): SeatCredentials => ({
  playerId: crypto.randomUUID(),
  sessionToken: crypto.randomUUID(),
  joined: true,
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("RoomClient seats", () => {
  it("joins with fresh credentials and remembers the confirmed seat", () => {
    const { client, store, socket } = setup();
    expect(client.getState().seat).toBe("needs_join");
    client.join(profile);
    expect(socket.sent).toEqual([]);
    const pending = store.load("ABCD");
    expect(pending).toMatchObject({ joined: false });
    socket.connect();
    expect(socket.types()).toEqual(["PING", "JOIN_ROOM"]);
    expect(socket.last()).toMatchObject({
      session: { ...profile, playerId: pending?.playerId, sessionToken: pending?.sessionToken },
    });
    socket.receive(snapshot(pending?.playerId ?? ""));
    expect(client.getState()).toMatchObject({ seat: "seated", status: "online" });
    expect(store.load("ABCD")).toMatchObject({ joined: true, playerId: pending?.playerId });
  });

  it("reclaims a stored seat on every connection", () => {
    const seat = seated();
    const { client, socket } = setup(seat);
    expect(client.getState().seat).toBe("joining");
    socket.connect();
    const first = socket.last();
    expect(first).toEqual({
      type: "RECLAIM_SEAT",
      playerId: seat.playerId,
      sessionToken: seat.sessionToken,
      tab: { id: expect.any(String) as string, attempt: 1 },
    });
    socket.receive(snapshot(seat.playerId));
    socket.drop(1006);
    expect(client.getState().status).toBe("reconnecting");
    socket.connect();
    expect(socket.types().filter((type) => type === "RECLAIM_SEAT")).toHaveLength(2);
    // Same page, later attempt: the server can tell a late claim from the old socket apart.
    expect(socket.last().tab).toEqual({ ...(first.tab as object), attempt: 2 });
  });

  it("waits for identity confirmation before reclaiming a stored seat", () => {
    const seat = seated();
    const { client, socket } = setup(seat, false);
    expect(client.getState().seat).toBe("needs_join");
    socket.connect();
    expect(socket.types()).toEqual(["PING"]);
    client.join(profile);
    expect(socket.types().at(-1)).toBe("RECLAIM_SEAT");
    expect(socket.last()).toMatchObject({
      playerId: seat.playerId,
      sessionToken: seat.sessionToken,
    });
    socket.receive(snapshot(seat.playerId));
    expect(socket.types().at(-1)).toBe("UPDATE_PROFILE");
    expect(socket.last()).toEqual({ type: "UPDATE_PROFILE", profile });
  });

  it("refreshes an already-confirmed profile after automatic reclaim", () => {
    const seat = seated();
    const { socket } = setup(seat, true, profile);
    socket.connect();
    expect(socket.types().at(-1)).toBe("RECLAIM_SEAT");
    socket.receive(snapshot(seat.playerId));
    expect(socket.types().at(-1)).toBe("UPDATE_PROFILE");
    expect(socket.last()).toEqual({ type: "UPDATE_PROFILE", profile });
  });

  it("forgets a seat the server no longer knows", () => {
    const { client, store, socket } = setup(seated());
    socket.connect();
    socket.receive({ type: "ERROR", reason: "seat_not_found" });
    expect(client.getState()).toMatchObject({ seat: "needs_join", snapshot: null });
    expect(client.getState().error?.reason).toBe("seat_not_found");
    expect(store.load("ABCD")).toBeNull();
  });

  it("hands the join form back when the server refuses the join", () => {
    const { client, socket } = setup();
    socket.connect();
    client.join(profile);
    socket.receive({ type: "ERROR", reason: "room_full" });
    expect(client.getState()).toMatchObject({ seat: "needs_join", error: { reason: "room_full" } });
  });

  it("surfaces only notices that arrive after the first snapshot", () => {
    const seat = seated();
    const { client, socket } = setup(seat);
    socket.connect();
    socket.receive(snapshot(seat.playerId, 1, 4));
    expect(client.getState().notice).toBeNull();
    socket.receive(snapshot(seat.playerId, 2, 4));
    expect(client.getState().notice).toBeNull();
    socket.receive(snapshot(seat.playerId, 3, 5));
    expect(client.getState().notice?.seq).toBe(5);
  });

  it("waits for the server to confirm a leave", () => {
    const seat = seated();
    const { client, store, socket } = setup(seat);
    socket.connect();
    socket.receive(snapshot(seat.playerId));
    expect(client.leave()).toBe(true);
    expect(socket.types()).toContain("LEAVE_ROOM");
    expect(client.getState()).toMatchObject({ status: "online", leaving: true, seat: "seated" });
    socket.drop(CloseCode.left);
    expect(client.getState()).toMatchObject({ status: "ended", ended: "left", snapshot: null });
    expect(store.load("ABCD")).toBeNull();
  });

  it("keeps the player seated when leave cannot be sent", () => {
    const seat = seated();
    const { client, store } = setup(seat);
    expect(client.leave()).toBe(false);
    expect(client.getState()).toMatchObject({
      status: "connecting",
      leaving: false,
      seat: "joining",
    });
    expect(store.load("ABCD")).toEqual(seat);
  });

  it("reconnects and retries leave if the server never confirms", () => {
    const seat = seated();
    const { client, socket, sockets } = setup(seat);
    socket.connect();
    socket.receive(snapshot(seat.playerId));
    client.leave();
    vi.advanceTimersByTime(LEAVE_TIMEOUT_MS);
    const retry = sockets[1];
    expect(retry).toBeDefined();
    expect(client.getState()).toMatchObject({ status: "reconnecting", leaving: true });
    retry?.connect();
    expect(retry?.last()).toMatchObject({ type: "LEAVE_ROOM" });
    retry?.drop(CloseCode.left);
    expect(client.getState()).toMatchObject({ status: "ended", ended: "left", leaving: false });
  });

  it("ignores malformed frames and snapshots for someone else", () => {
    const seat = seated();
    const { client, socket } = setup(seat);
    socket.connect();
    socket.receive("{not json");
    socket.receive({ type: "STATE_SNAPSHOT", code: "nope" });
    socket.receive(snapshot(crypto.randomUUID()));
    expect(client.getState().snapshot).toBeNull();
  });
});

describe("RoomClient close codes", () => {
  it("stops on kick, forgetting the seat until the player rejoins", () => {
    const { client, store, socket } = setup(seated());
    socket.connect();
    socket.drop(CloseCode.kicked);
    expect(client.getState()).toMatchObject({
      status: "ended",
      ended: "kicked",
      seat: "needs_join",
    });
    expect(store.load("ABCD")).toBeNull();
    client.retry();
    expect(socket.reconnects).toBe(1);
    client.join(profile);
    socket.connect();
    expect(socket.types().at(-1)).toBe("JOIN_ROOM");
  });

  it("keeps the seat when another tab takes over, and takes it back on retry", () => {
    const seat = seated();
    const { client, store, socket } = setup(seat);
    socket.connect();
    socket.drop(CloseCode.replaced);
    expect(client.getState()).toMatchObject({ status: "ended", ended: "replaced" });
    expect(store.load("ABCD")).toEqual(seat);
    client.retry();
    socket.connect();
    expect(socket.types().at(-1)).toBe("RECLAIM_SEAT");
  });

  it("never retries a room that is gone", () => {
    const { client, socket } = setup(seated());
    socket.drop(CloseCode.roomGone);
    client.retry();
    expect(socket.reconnects).toBe(0);
    expect(client.getState().ended).toBe("room_gone");
  });

  it("ignores events from a stopped socket", () => {
    const { client, socket } = setup(seated());
    client.stop();
    expect(socket.closed).toBe(true);
    socket.connect();
    expect(client.getState().status).toBe("connecting");
  });
});

describe("RoomClient liveness", () => {
  it("reconnects after three missed heartbeat pongs", () => {
    const { client, socket } = setup(seated());
    socket.connect();
    vi.advanceTimersByTime(HEARTBEAT_MS);
    expect(socket.sent.at(-1)).toBe("ping");
    socket.receive("pong");
    vi.advanceTimersByTime(HEARTBEAT_MS * 3);
    expect(socket.reconnects).toBe(0);
    vi.advanceTimersByTime(HEARTBEAT_MS);
    expect(socket.reconnects).toBe(1);
    expect(client.getState().status).toBe("reconnecting");
  });

  it("resyncs on foreground and reconnects when a frozen socket stays silent", () => {
    const seat = seated();
    const { socket, client } = setup(seat);
    socket.connect();
    socket.receive(snapshot(seat.playerId));
    client.foreground();
    expect(socket.types().slice(-2)).toEqual(["PING", "SYNC_REQUEST"]);
    socket.receive(snapshot(seat.playerId, 2));
    vi.advanceTimersByTime(RESYNC_TIMEOUT_MS);
    expect(socket.reconnects).toBe(0);
    client.foreground();
    vi.advanceTimersByTime(RESYNC_TIMEOUT_MS);
    expect(socket.reconnects).toBe(1);
  });

  it("replaces a closed socket after foregrounding instead of waiting through backoff", () => {
    const { client, socket, sockets } = setup(seated());
    socket.connect();
    socket.drop(1006);
    client.foreground();
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(2_000);
    expect(sockets).toHaveLength(2);
    expect(client.getState().status).toBe("reconnecting");
  });

  it("replaces the initial closed socket after foreground debounce", () => {
    const { client, socket, sockets } = setup(seated());
    client.foreground();
    expect(socket.reconnects).toBe(0);
    vi.advanceTimersByTime(2_000);
    expect(sockets).toHaveLength(2);
  });

  it("estimates the server clock from the fastest PONG", () => {
    const { client, socket } = setup(seated());
    socket.connect();
    const now = Date.now();
    vi.advanceTimersByTime(400);
    socket.receive({ type: "PONG", sentAt: now, serverTime: now + 10_000 });
    expect(client.getState().clockOffsetMs).toBe(10_000 + 200 - 400);
    const second = Date.now();
    vi.advanceTimersByTime(100);
    socket.receive({ type: "PONG", sentAt: second, serverTime: second + 5_050 });
    expect(client.getState().clockOffsetMs).toBe(5_000);
  });
});
