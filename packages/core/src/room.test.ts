import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { GameModule } from "./game-module.ts";
import type { GameRegistry } from "./registry.ts";
import { CloseCode, MAX_SEATS, Nickname } from "./protocol.ts";
import type { RoomClientMessage, RoomServerMessage, RoomSession } from "./protocol.ts";
import { shuffle } from "./random.ts";
import { INVALID_ACTION, createRegistry, registerGame } from "./registry.ts";
import {
  EMPTY_ROOM_TTL_MS,
  HOST_GRACE_MS,
  INACTIVE_ROOM_TTL_MS,
  createRoom,
  nextRoomAlarm,
  projectRoom,
  reduceRoom,
} from "./room.ts";
import type { RoomInput, RoomResult, RoomState } from "./room.ts";
import { seededRng } from "./testing.ts";

const TallyConfig = z.strictObject({ target: z.int().min(1).max(30), secret: z.string().max(20) });
const TallyAction = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("tap") }),
  z.strictObject({ type: z.literal("noop") }),
]);
interface TallyState {
  players: string[];
  count: number;
  target: number;
  secrets: Record<string, string>;
  endsAt: number | null;
  forced: number;
}

const tally: GameModule<
  TallyState,
  z.infer<typeof TallyAction>,
  z.infer<typeof TallyConfig>,
  { count: number; mySecret: string | null; forced: number }
> = {
  id: "tally",
  version: 1,
  minPlayers: 2,
  maxPlayers: 6,
  configSchema: TallyConfig,
  actionSchema: TallyAction,
  defaultConfig: () => ({ target: 3, secret: "" }),
  startError: (count, config) => (config.target > count * 5 ? "Target too high" : null),
  publicConfig: (config) => ({ target: config.target }),
  initGame: (players, config, { nowMs, rng }) => ({
    players: players.map((player) => player.playerId),
    count: 0,
    target: config.target,
    secrets: Object.fromEntries(
      shuffle(rng, players).map((player, index) => [player.playerId, `secret-${index}`]),
    ),
    endsAt: nowMs + 10_000,
    forced: 0,
  }),
  applyAction: (state, _playerId, action) =>
    action.type === "noop"
      ? { ok: true, state }
      : { ok: true, state: { ...state, count: state.count + 1 } },
  projectStateForPlayer: (state, playerId) => ({
    count: state.count,
    mySecret: state.secrets[playerId] ?? null,
    forced: state.forced,
  }),
  isGameOver: (state) => state.count >= state.target,
  phaseKey: (state) => String(state.forced),
  nextDeadline: (state) => state.endsAt,
  onDeadline: (state) => ({ ...state, count: state.target, endsAt: null }),
  forceNextPhase: (state) => ({ ...state, forced: state.forced + 1 }),
  removePlayer: (state, playerId) =>
    state.players.length <= 2
      ? null
      : { ...state, players: state.players.filter((id) => id !== playerId) },
};

// Same game with an engine bug: every action throws.
const boom: typeof tally = {
  ...tally,
  id: "boom",
  applyAction: () => {
    throw new Error("engine bug");
  },
};

const registry = createRegistry([registerGame(tally), registerGame(boom)]);
const T0 = 1_700_000_000_000;

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;
}

function person(n: number): RoomSession {
  return { playerId: uuid(n), sessionToken: uuid(500 + n), nickname: `P${n}`, avatarSeed: `s${n}` };
}

/** Player n's page load; each reconnect from that page counts one attempt higher. */
const tab = (n: number, attempt = 1) => ({ id: uuid(900 + n), attempt });
const join = (n: number, attempt = 1): Extract<RoomClientMessage, { type: "JOIN_ROOM" }> => ({
  type: "JOIN_ROOM",
  session: person(n),
  tab: tab(n, attempt),
});
const reclaim = (n: number, attempt = 1): Extract<RoomClientMessage, { type: "RECLAIM_SEAT" }> => ({
  type: "RECLAIM_SEAT",
  playerId: uuid(n),
  sessionToken: uuid(500 + n),
  tab: tab(n, attempt),
});
const host = (action: Extract<RoomClientMessage, { type: "HOST_COMMAND" }>["action"]) =>
  ({ type: "HOST_COMMAND", action }) satisfies RoomClientMessage;

class Harness {
  room: RoomState;
  deleted = false;
  now = T0;
  readonly live = new Set<string>();

  constructor(readonly games: GameRegistry = registry) {
    this.room = createRoom("ABCD", person(1), T0);
  }

  /** Creator reclaims on socket s1, players 2..n join on sockets s2..sn. */
  static seated(count: number, games: GameRegistry = registry): Harness {
    const harness = new Harness(games);
    harness.send("s1", reclaim(1));
    for (let n = 2; n <= count; n++) harness.send(`s${n}`, join(n));
    return harness;
  }

  send(socketId: string, message: RoomClientMessage): RoomResult {
    this.live.add(socketId);
    return this.apply({ kind: "message", socketId, message });
  }

  drop(socketId: string): RoomResult {
    this.live.delete(socketId);
    return this.apply({ kind: "disconnect", socketId });
  }

  tick(advanceMs = 0): RoomResult {
    this.now += advanceMs;
    return this.apply({ kind: "tick" });
  }

  apply(input: RoomInput): RoomResult {
    const result = reduceRoom(this.room, input, {
      now: this.now,
      rng: seededRng(7),
      registry: this.games,
      liveSockets: this.live,
    });
    for (const close of result.closes) this.live.delete(close.socketId);
    if (result.room === null) this.deleted = true;
    // Round-trip through JSON exactly like Durable Object storage does.
    else this.room = JSON.parse(JSON.stringify(result.room)) as RoomState;
    return result;
  }

  view(n: number) {
    return projectRoom(this.room, uuid(n), this.games, this.now);
  }

  seat(n: number) {
    return this.room.seats.find((seat) => seat.playerId === uuid(n));
  }
}

function errorOf(result: RoomResult): RoomServerMessage | undefined {
  return result.replies.find((reply) => reply.type === "ERROR");
}

function startedTally(count: number): Harness {
  const harness = Harness.seated(count);
  harness.send("s1", { type: "SELECT_GAME", gameId: "tally" });
  expect(errorOf(harness.send("s1", { type: "START_GAME" }))).toBeUndefined();
  return harness;
}

describe("seats and sessions", () => {
  it("makes the creator host and marks them online once their socket reclaims", () => {
    const harness = new Harness();
    expect(harness.room.hostId).toBe(uuid(1));
    const result = harness.send("s1", reclaim(1));
    expect(result).toMatchObject({ changed: true, syncSelf: true, replies: [] });
    expect(harness.view(1).players[0]).toMatchObject({ connected: true, nickname: "P1" });
    expect(harness.room.hostAwaySince).toBeNull();
  });

  it("rejects a wrong session token without touching the seat", () => {
    const harness = Harness.seated(2);
    const before = harness.room;
    const result = harness.send("thief", {
      type: "RECLAIM_SEAT",
      playerId: uuid(2),
      sessionToken: uuid(999),
      tab: tab(99),
    });
    expect(errorOf(result)).toMatchObject({ reason: "invalid_session" });
    expect(result.changed).toBe(false);
    expect(harness.room).toEqual(before);
    const hijack = harness.send("thief", {
      type: "JOIN_ROOM",
      session: { ...person(2), sessionToken: uuid(999) },
      tab: tab(99),
    });
    expect(errorOf(hijack)).toMatchObject({ reason: "invalid_session" });
    expect(harness.seat(2)?.socketId).toBe("s2");
  });

  it("never creates a seat from RECLAIM_SEAT", () => {
    const harness = Harness.seated(1);
    const result = harness.send("s9", reclaim(9));
    expect(errorOf(result)).toMatchObject({ reason: "seat_not_found" });
    expect(harness.room.seats).toHaveLength(1);
  });

  it("treats a repeated JOIN_ROOM on the same socket as a no-op resync", () => {
    const harness = Harness.seated(2);
    const result = harness.send("s2", join(2));
    expect(result).toMatchObject({ changed: false, syncSelf: true, closes: [] });
    expect(harness.room.seats).toHaveLength(2);
  });

  it("ignores a late claim from a socket the same page already replaced", () => {
    const harness = Harness.seated(2);
    harness.send("s2b", join(2, 2));
    const late = harness.send("s2", join(2, 1));
    expect(late.closes).toEqual([{ socketId: "s2", code: CloseCode.replaced, reason: "stale" }]);
    expect(harness.seat(2)?.socketId).toBe("s2b");
    harness.send("s2c", { ...join(2), tab: { id: uuid(800), attempt: 1 } });
    expect(harness.seat(2)?.socketId).toBe("s2c");
  });

  it("rejects invisible or direction-flipping nicknames", () => {
    for (const name of ["\u200B\u200B", "Aman\u202E", " \u0301 ", "\u3164", "\u2800"]) {
      expect(Nickname.safeParse(name).success).toBe(false);
    }
    for (const name of ["अमन", "Priya 🌸", "👩🏽‍💻", "🇮🇳", "Zo\u00EB"]) {
      expect(Nickname.safeParse(name).success).toBe(true);
    }
    expect(Nickname.parse("  Neha ")).toBe("Neha");
  });

  it("closes the older socket when the same seat is claimed from a second tab", () => {
    const harness = Harness.seated(2);
    const result = harness.send("s2-new", { ...join(2), tab: { id: uuid(800), attempt: 1 } });
    expect(result.closes).toEqual([
      { socketId: "s2", code: CloseCode.replaced, reason: "replaced" },
    ]);
    expect(harness.seat(2)?.socketId).toBe("s2-new");
    expect(harness.room.seats).toHaveLength(2);
  });

  it("refuses to bind one socket to two seats", () => {
    const harness = Harness.seated(2);
    expect(errorOf(harness.send("s2", join(3)))).toMatchObject({ reason: "invalid_session" });
    expect(harness.room.seats).toHaveLength(2);
  });

  it("caps the room at twelve seats", () => {
    const harness = Harness.seated(MAX_SEATS);
    expect(errorOf(harness.send("late", join(40)))).toMatchObject({ reason: "room_full" });
    expect(harness.room.seats).toHaveLength(MAX_SEATS);
  });

  it("gives duplicate nicknames a numeric suffix", () => {
    const harness = Harness.seated(2);
    harness.send("s3", { ...join(3), session: { ...person(3), nickname: "p1" } });
    harness.send("s4", { ...join(4), session: { ...person(4), nickname: "P1" } });
    expect(harness.room.seats.map((seat) => seat.nickname)).toEqual(["P1", "P2", "p1 2", "P1 3"]);
    harness.send("s2", {
      type: "UPDATE_PROFILE",
      profile: { nickname: "Devi", avatarSeed: "new" },
    });
    expect(harness.seat(2)).toMatchObject({ nickname: "Devi", avatarSeed: "new" });
  });

  it("rejects room messages from sockets that have not joined", () => {
    const harness = Harness.seated(1);
    for (const message of [
      { type: "SYNC_REQUEST" },
      { type: "SET_READY", ready: true },
      { type: "START_GAME" },
    ] satisfies RoomClientMessage[]) {
      expect(errorOf(harness.send("stranger", message))).toMatchObject({ reason: "not_joined" });
    }
  });

  it("answers PING with the server time to anyone", () => {
    const harness = new Harness();
    const result = harness.send("anyone", { type: "PING", sentAt: 12 });
    expect(result.replies).toEqual([{ type: "PONG", sentAt: 12, serverTime: T0 }]);
  });

  it("never puts session tokens in any snapshot", () => {
    const harness = startedTally(4);
    const tokens = harness.room.seats.map((seat) => seat.sessionToken);
    for (let n = 1; n <= 4; n++) {
      const wire = JSON.stringify(harness.view(n));
      for (const token of tokens) expect(wire).not.toContain(token);
    }
  });
});

describe("lobby and host controls", () => {
  it("lets only the host select, configure and start", () => {
    const harness = Harness.seated(3);
    for (const message of [
      { type: "SELECT_GAME", gameId: "tally" },
      { type: "UPDATE_CONFIG", config: { target: 2, secret: "x" } },
      { type: "START_GAME" },
      host({ command: "RESET_TO_LOBBY", seq: 1 }),
    ] satisfies RoomClientMessage[]) {
      expect(errorOf(harness.send("s2", message))).toMatchObject({ reason: "not_host" });
    }
    expect(errorOf(harness.send("s1", { type: "SELECT_GAME", gameId: "chess" }))).toMatchObject({
      reason: "unknown_game",
    });
    expect(errorOf(harness.send("s1", { type: "START_GAME" }))).toMatchObject({
      reason: "no_game",
    });
  });

  it("resets ready flags when the host picks a different game", () => {
    const harness = Harness.seated(2);
    harness.send("s2", { type: "SET_READY", ready: true });
    expect(harness.view(1).players[1]?.ready).toBe(true);
    harness.send("s1", { type: "SELECT_GAME", gameId: "tally" });
    expect(harness.view(1).players[1]?.ready).toBe(false);
  });

  it("validates config and shows other players only the public part", () => {
    const harness = Harness.seated(2);
    harness.send("s1", { type: "SELECT_GAME", gameId: "tally" });
    const bad = harness.send("s1", { type: "UPDATE_CONFIG", config: { target: 99, secret: "" } });
    expect(errorOf(bad)).toMatchObject({ reason: "invalid_config" });
    harness.send("s1", { type: "UPDATE_CONFIG", config: { target: 4, secret: "inside-joke" } });
    expect(harness.view(1).config).toEqual({ target: 4, secret: "inside-joke" });
    expect(harness.view(2).config).toEqual({ target: 4 });
    expect(JSON.stringify(harness.view(2))).not.toContain("inside-joke");
  });

  it("checks player counts and the module's own start rules", () => {
    const solo = Harness.seated(1);
    solo.send("s1", { type: "SELECT_GAME", gameId: "tally" });
    expect(errorOf(solo.send("s1", { type: "START_GAME" }))).toMatchObject({
      reason: "bad_player_count",
      detail: "Needs 2–6 players",
    });
    const duo = Harness.seated(2);
    duo.send("s1", { type: "SELECT_GAME", gameId: "tally" });
    duo.send("s1", { type: "UPDATE_CONFIG", config: { target: 11, secret: "" } });
    expect(errorOf(duo.send("s1", { type: "START_GAME" }))).toMatchObject({
      reason: "invalid_config",
      detail: "Target too high",
    });
    expect(duo.room.game).toBeNull();
  });

  it("moves host to the first online player after 45 seconds away", () => {
    const harness = Harness.seated(3);
    harness.drop("s1");
    expect(harness.room.hostAwaySince).toBe(T0);
    harness.tick(HOST_GRACE_MS - 1);
    expect(harness.room.hostId).toBe(uuid(1));
    harness.tick(1);
    expect(harness.room.hostId).toBe(uuid(2));
    expect(harness.room.notice).toMatchObject({ kind: "host_moved", name: "P2" });
  });

  it("keeps the host who comes back inside the grace window", () => {
    const harness = Harness.seated(2);
    harness.drop("s1");
    harness.now += HOST_GRACE_MS - 5_000;
    harness.send("s1b", reclaim(1, 2));
    harness.tick(60_000);
    expect(harness.room.hostId).toBe(uuid(1));
    expect(harness.room.hostAwaySince).toBeNull();
  });

  it("hands host over at once when the host leaves", () => {
    const harness = Harness.seated(3);
    const result = harness.send("s1", { type: "LEAVE_ROOM" });
    expect(result.closes).toEqual([{ socketId: "s1", code: CloseCode.left, reason: "left" }]);
    expect(harness.room.hostId).toBe(uuid(2));
    expect(harness.room.notice).toMatchObject({ kind: "left", name: "P1" });
  });

  it("transfers host on request and rejects bad targets", () => {
    const harness = Harness.seated(3);
    expect(
      errorOf(harness.send("s1", host({ command: "TRANSFER_HOST", playerId: uuid(1) }))),
    ).toMatchObject({ reason: "invalid_target" });
    harness.send("s1", host({ command: "TRANSFER_HOST", playerId: uuid(3) }));
    expect(harness.room.hostId).toBe(uuid(3));
    expect(errorOf(harness.send("s1", { type: "SELECT_GAME", gameId: "tally" }))).toMatchObject({
      reason: "not_host",
    });
  });

  it("kicks a player, closes their socket and blocks a silent rejoin by reclaim", () => {
    const harness = Harness.seated(3);
    expect(
      errorOf(harness.send("s1", host({ command: "KICK_PLAYER", playerId: uuid(1) }))),
    ).toMatchObject({ reason: "invalid_target" });
    const result = harness.send("s1", host({ command: "KICK_PLAYER", playerId: uuid(3) }));
    expect(result.closes).toEqual([{ socketId: "s3", code: CloseCode.kicked, reason: "kicked" }]);
    expect(harness.room.notice).toMatchObject({ kind: "kicked", name: "P3" });
    expect(errorOf(harness.send("s3b", reclaim(3, 2)))).toMatchObject({
      reason: "seat_not_found",
    });
  });
});

describe("presence and cleanup", () => {
  it("marks seats offline when their sockets vanished without a close event", () => {
    const harness = Harness.seated(3);
    harness.live.clear();
    harness.live.add("s1");
    const result = harness.tick();
    expect(result.changed).toBe(true);
    expect(harness.view(1).players.map((player) => player.connected)).toEqual([true, false, false]);
  });

  it("deletes the room thirty minutes after the last player disconnects", () => {
    const harness = Harness.seated(2);
    harness.drop("s1");
    harness.drop("s2");
    expect(harness.room.emptySince).toBe(T0);
    harness.tick(EMPTY_ROOM_TTL_MS - 1);
    expect(harness.deleted).toBe(false);
    harness.tick(1);
    expect(harness.deleted).toBe(true);
  });

  it("deletes a room with no state change for six hours even while sockets stay open", () => {
    const harness = Harness.seated(2);
    harness.now += INACTIVE_ROOM_TTL_MS;
    harness.send("s1", { type: "SYNC_REQUEST" });
    expect(harness.deleted).toBe(true);
  });

  it("schedules the earliest of game deadline, host grace and expiry", () => {
    const harness = startedTally(3);
    expect(nextRoomAlarm(harness.room, registry, harness.now)).toBe(T0 + 10_000);
    harness.drop("s1");
    expect(nextRoomAlarm(harness.room, registry, harness.now)).toBe(T0 + 10_000);
    harness.send("s1", reclaim(1, 2));
    harness.tick(10_000);
    expect(nextRoomAlarm(harness.room, registry, harness.now)).toBe(
      harness.room.activeAt + INACTIVE_ROOM_TTL_MS,
    );
    harness.drop("s1");
    expect(nextRoomAlarm(harness.room, registry, harness.now)).toBe(harness.now + HOST_GRACE_MS);
  });

  it("does not schedule host migration when nobody could take over", () => {
    const harness = Harness.seated(1);
    harness.drop("s1");
    expect(nextRoomAlarm(harness.room, registry, harness.now)).toBe(T0 + EMPTY_ROOM_TTL_MS);
  });
});

describe("games inside the room", () => {
  it("projects only each player's own secret", () => {
    const harness = startedTally(4);
    const secrets = new Set<string>();
    for (let n = 1; n <= 4; n++) {
      const view = harness.view(n).game?.view as { mySecret: string };
      secrets.add(view.mySecret);
      const others = [1, 2, 3, 4].filter((other) => other !== n);
      const wire = JSON.stringify(harness.view(n));
      for (const other of others) {
        const theirs = (harness.view(other).game?.view as { mySecret: string }).mySecret;
        expect(wire).not.toContain(theirs);
      }
    }
    expect(secrets.size).toBe(4);
  });

  it("seats late joiners as spectators with no view until the next game", () => {
    const harness = startedTally(2);
    harness.send("s3", join(3));
    const spectator = harness.view(3);
    expect(spectator.game).toMatchObject({ view: null, players: [uuid(1), uuid(2)] });
    expect(spectator.players[2]).toMatchObject({ inGame: false });
    expect(
      errorOf(harness.send("s3", { type: "GAME_ACTION", seq: 1, action: { type: "tap" } })),
    ).toEqual({ type: "ERROR", reason: "not_in_game" });
    harness.send("s1", host({ command: "PLAY_AGAIN", seq: 1 }));
    expect(harness.view(3).game?.players).toHaveLength(3);
    expect(harness.room.notice).toMatchObject({ kind: "game_restarted" });
  });

  it("rejects malformed and out-of-phase actions and skips no-op broadcasts", () => {
    const harness = startedTally(2);
    expect(
      errorOf(harness.send("s2", { type: "GAME_ACTION", seq: 1, action: { type: "steal" } })),
    ).toMatchObject({ reason: "action_rejected", detail: INVALID_ACTION });
    expect(
      harness.send("s2", { type: "GAME_ACTION", seq: 1, action: { type: "noop" } }).changed,
    ).toBe(false);
    expect(errorOf(harness.send("s1", { type: "SET_READY", ready: true }))).toMatchObject({
      reason: "out_of_phase",
    });
    for (let tap = 0; tap < 3; tap++) {
      harness.send("s1", { type: "GAME_ACTION", seq: 1, action: { type: "tap" } });
    }
    expect(harness.view(1).game?.over).toBe(true);
    expect(
      errorOf(harness.send("s1", { type: "GAME_ACTION", seq: 1, action: { type: "tap" } })),
    ).toMatchObject({ reason: "out_of_phase" });
  });

  it("runs due deadlines before applying a late action", () => {
    const harness = startedTally(2);
    harness.now += 10_000;
    const late = harness.send("s1", { type: "GAME_ACTION", seq: 1, action: { type: "tap" } });
    expect(errorOf(late)).toMatchObject({ reason: "out_of_phase" });
    expect(harness.view(1).game?.over).toBe(true);
  });

  it("supports force, reset, switch and play again", () => {
    const harness = startedTally(3);
    expect(harness.view(2).game).toMatchObject({ seq: 1, phase: "0" });
    harness.send("s1", host({ command: "FORCE_NEXT_PHASE", seq: 1, phase: "0" }));
    expect(harness.view(2).game?.view).toMatchObject({ forced: 1 });
    harness.send("s1", host({ command: "RESET_TO_LOBBY", seq: 1 }));
    expect(harness.room.game).toBeNull();
    expect(harness.room.notice).toMatchObject({ kind: "game_reset" });
    harness.send("s1", { type: "START_GAME" });
    expect(harness.view(2).game?.seq).toBe(2);
    harness.send("s1", host({ command: "SWITCH_GAME", seq: 2, gameId: "tally" }));
    expect(harness.room.game).toBeNull();
    expect(harness.room.selectedGameId).toBe("tally");
  });

  it("preserves private game history across replay and returning to the lobby", () => {
    const historySchema = z.object({ marker: z.literal("private-history"), count: z.number() });
    const remembering: typeof tally = {
      ...tally,
      id: "remembering",
      initGame(players, config, ctx, previous) {
        const state = tally.initGame(players, config, ctx);
        const count = previous === undefined ? 0 : historySchema.parse(previous).count;
        return { ...state, forced: count + 1 };
      },
      exportHistory: (state) => ({ marker: "private-history", count: state.forced }),
    };
    const games = createRegistry([registerGame(remembering)]);
    const harness = Harness.seated(2, games);
    harness.send("s1", { type: "SELECT_GAME", gameId: "remembering" });
    harness.send("s1", { type: "START_GAME" });
    expect(harness.view(1).game?.view).toMatchObject({ forced: 1 });
    harness.send("s1", host({ command: "PLAY_AGAIN", seq: 1 }));
    expect(harness.view(1).game?.view).toMatchObject({ forced: 2 });
    expect(JSON.stringify(harness.view(2))).not.toContain("private-history");
    harness.send("s1", host({ command: "RESET_TO_LOBBY", seq: 2 }));
    harness.send("s1", { type: "START_GAME" });
    expect(harness.view(1).game?.view).toMatchObject({ forced: 3 });
  });

  it("applies a repeated skip, reset or play again tap only once", () => {
    const harness = startedTally(3);
    const skip = host({ command: "FORCE_NEXT_PHASE", seq: 1, phase: "0" });
    harness.send("s1", skip);
    const repeat = harness.send("s1", skip);
    expect(repeat).toMatchObject({ changed: false, syncSelf: true, replies: [] });
    expect(harness.view(2).game?.view).toMatchObject({ forced: 1 });

    harness.send("s1", host({ command: "PLAY_AGAIN", seq: 1 }));
    expect(harness.send("s1", host({ command: "PLAY_AGAIN", seq: 1 }))).toMatchObject({
      changed: false,
      replies: [],
    });
    expect(harness.send("s1", { type: "START_GAME" })).toMatchObject({
      changed: false,
      replies: [],
    });
    expect(harness.view(1).game?.seq).toBe(2);
    expect(
      harness.send("s1", {
        type: "GAME_ACTION",
        seq: 1,
        action: { type: "tap" },
      }),
    ).toMatchObject({ changed: false, syncSelf: true });
    expect(
      harness.send("s1", {
        type: "GAME_ACTION",
        seq: 2,
        action: { type: "tap" },
      }).changed,
    ).toBe(true);

    harness.send("s1", host({ command: "RESET_TO_LOBBY", seq: 2 }));
    harness.send("s1", { type: "START_GAME" });
    // A reset tap meant for game 2 must not end game 3.
    expect(harness.send("s1", host({ command: "RESET_TO_LOBBY", seq: 2 })).changed).toBe(false);
    expect(harness.view(1).game?.seq).toBe(3);
  });

  it("drops a skip that loses the race against the phase timer", () => {
    const harness = startedTally(2);
    harness.now += 10_000;
    const late = harness.send("s1", host({ command: "FORCE_NEXT_PHASE", seq: 1, phase: "0" }));
    expect(errorOf(late)).toBeUndefined();
    expect(harness.view(1).game).toMatchObject({ over: true, view: { forced: 0 } });
  });

  it("treats repeated kick and transfer taps as no-ops", () => {
    const harness = Harness.seated(3);
    const kick = host({ command: "KICK_PLAYER", playerId: uuid(3) });
    harness.send("s1", kick);
    expect(harness.send("s1", kick)).toMatchObject({ changed: false, replies: [] });
    const transfer = host({ command: "TRANSFER_HOST", playerId: uuid(2) });
    harness.send("s1", transfer);
    expect(harness.send("s1", transfer)).toMatchObject({ changed: false, replies: [] });
    expect(harness.room.hostId).toBe(uuid(2));
  });

  it("keeps the private config from a player who becomes host mid-game", () => {
    const harness = Harness.seated(2);
    harness.send("s1", { type: "SELECT_GAME", gameId: "tally" });
    harness.send("s1", { type: "UPDATE_CONFIG", config: { target: 4, secret: "inside-joke" } });
    harness.send("s1", { type: "START_GAME" });
    harness.send("s1", host({ command: "TRANSFER_HOST", playerId: uuid(2) }));
    expect(harness.view(2).config).toEqual({ target: 4 });
    expect(JSON.stringify(harness.view(2))).not.toContain("inside-joke");
  });

  it("drops a game whose engine throws and keeps the room running", () => {
    const harness = Harness.seated(2);
    harness.send("s1", { type: "SELECT_GAME", gameId: "boom" });
    harness.send("s1", { type: "START_GAME" });
    const result = harness.send("s2", {
      type: "GAME_ACTION",
      seq: 1,
      action: { type: "tap" },
    });
    expect(result.fault).toBeInstanceOf(Error);
    expect(harness.room.game).toBeNull();
    expect(harness.room.notice).toMatchObject({ kind: "game_reset" });
    expect(errorOf(harness.send("s1", { type: "START_GAME" }))).toBeUndefined();
    expect(harness.room.game?.seq).toBe(2);
  });

  it("removes a kicked player from the running game when the engine allows it", () => {
    const harness = startedTally(3);
    harness.send("s1", host({ command: "KICK_PLAYER", playerId: uuid(3) }));
    expect(harness.room.game?.players).toEqual([uuid(1), uuid(2)]);
    harness.send("s2", { type: "LEAVE_ROOM" });
    expect(harness.room.game).toBeNull();
    expect(harness.room.notice).toMatchObject({ kind: "game_ended_player_left", name: "P2" });
  });

  it("returns to the lobby when the stored game came from another engine version", () => {
    const harness = startedTally(2);
    if (harness.room.game) harness.room.game.version = 0;
    harness.tick();
    expect(harness.room.game).toBeNull();
    expect(harness.room.notice).toMatchObject({ kind: "game_reset" });
  });
});
