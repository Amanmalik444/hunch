import {
  CloseCode,
  MAX_MESSAGE_LENGTH,
  ROOM_VERSION,
  RoomClientMessage,
  RoomSession,
  createRoom,
  nextRoomAlarm,
  projectRoom,
  reduceRoom,
} from "@mwp/core";
import type { RoomInput, RoomServerMessage, RoomState } from "@mwp/core";
import { Server } from "partyserver";
import type { Connection, WSMessage } from "partyserver";
import { z } from "zod";
import { registry } from "./games.ts";
import { cryptoRng } from "./rng.ts";

export const ROOM_KEY = "room";
export const UNKNOWN_ROOM_KEY = "unknown-room";
export const SWEEP_INTERVAL_MS = 60_000;
export const HEARTBEAT_TIMEOUT_MS = 90_000;
export const UNKNOWN_ROOM_CLOSE_MS = 1_000;

/** Server-issued socket identity; `connection.id` comes from the client and is not trusted. */
const SocketState = z.object({ sid: z.uuid(), at: z.number() });

function socketId(conn: Connection): string | null {
  const state = SocketState.safeParse(conn.state);
  return state.success ? state.data.sid : null;
}

function send(conn: Connection, message: RoomServerMessage): void {
  if (conn.readyState !== WebSocket.OPEN) return;
  try {
    conn.send(JSON.stringify(message));
  } catch (error) {
    console.error("Could not send a room projection", error);
  }
}

function parseMessage(raw: WSMessage): RoomClientMessage | null {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = RoomClientMessage.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/**
 * Thin Durable Object adapter: every event loads the room, runs the pure reducer from
 * `@mwp/core`, persists, and sends each seated socket its own projection.
 */
export class RoomServer extends Server<Env> {
  static override options = { hibernate: true };

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Raw "ping" frames are answered by the runtime without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  /** RPC from the Worker. Returns `false` if the code is already taken. */
  async createRoom(creator: RoomSession): Promise<boolean> {
    if (this.load()) return false;
    const room = createRoom(this.name, RoomSession.parse(creator), Date.now());
    this.ctx.storage.kv.put(ROOM_KEY, room);
    await this.schedule(room, 0);
    return true;
  }

  async roomStatus() {
    const room = this.load();
    if (!room) {
      await this.ctx.storage.deleteAll();
      return null;
    }
    const host = room.seats.find((seat) => seat.playerId === room.hostId);
    return {
      code: room.code,
      hostName: host?.nickname ?? null,
      playerCount: room.seats.length,
      connectedCount: room.seats.filter((seat) => seat.socketId !== null).length,
    };
  }

  override onConnect(conn: Connection): Promise<void> | undefined {
    const room = this.load();
    if (!room) {
      return this.rejectUnknownRoom(conn);
    }
    conn.setState({ sid: crypto.randomUUID(), at: Date.now() });
    return this.schedule(room, 1);
  }

  override onMessage(conn: Connection, raw: WSMessage): Promise<void> | undefined {
    if (conn.readyState !== WebSocket.OPEN) return;
    const sid = socketId(conn) ?? crypto.randomUUID();
    conn.setState({ sid, at: Date.now() });
    const message = parseMessage(raw);
    if (!message) {
      send(conn, { type: "ERROR", reason: "invalid_message" });
      return;
    }
    return this.run({ kind: "message", socketId: sid, message }, conn);
  }

  override onClose(conn: Connection): Promise<void> | undefined {
    return this.disconnect(conn);
  }

  override onError(conn: Connection): Promise<void> | undefined {
    return this.disconnect(conn);
  }

  override async onAlarm(): Promise<void> {
    if (!this.load()) {
      for (const conn of this.getConnections()) {
        if (conn.readyState === WebSocket.OPEN) conn.close(CloseCode.roomGone, "room_not_found");
      }
      await this.ctx.storage.deleteAll();
      return;
    }
    const now = Date.now();
    for (const conn of this.getConnections()) {
      const state = SocketState.safeParse(conn.state);
      const answered = this.ctx.getWebSocketAutoResponseTimestamp(conn)?.getTime() ?? 0;
      const seen = Math.max(answered, state.success ? state.data.at : 0);
      if (now - seen > HEARTBEAT_TIMEOUT_MS) conn.close(CloseCode.heartbeat, "heartbeat_timeout");
    }
    await this.run({ kind: "tick" });
  }

  private load(): RoomState | null {
    const room = this.ctx.storage.kv.get<RoomState>(ROOM_KEY);
    return room?.v === ROOM_VERSION ? room : null;
  }

  private disconnect(conn: Connection): Promise<void> | undefined {
    const sid = socketId(conn);
    return sid === null ? undefined : this.run({ kind: "disconnect", socketId: sid });
  }

  private async run(input: RoomInput, conn?: Connection): Promise<void> {
    const room = this.load();
    if (!room) {
      for (const socket of this.getConnections()) {
        if (socket.readyState === WebSocket.OPEN)
          socket.close(CloseCode.roomGone, "room_not_found");
      }
      await this.ctx.storage.deleteAll();
      return;
    }
    const now = Date.now();
    const closing = input.kind === "disconnect" ? input.socketId : null;
    const sockets = new Map<string, Connection>();
    for (const socket of this.getConnections()) {
      const sid = socketId(socket);
      if (sid !== null && socket.readyState === WebSocket.OPEN && sid !== closing)
        sockets.set(sid, socket);
    }
    if (
      input.kind === "message" &&
      (conn?.readyState !== WebSocket.OPEN || !sockets.has(input.socketId))
    )
      return;
    let result: ReturnType<typeof reduceRoom>;
    try {
      result = reduceRoom(room, input, {
        now,
        rng: cryptoRng,
        registry,
        liveSockets: new Set(sockets.keys()),
      });
    } catch (error) {
      console.error(`Room ${room.code}: reducer failed`, error);
      await this.schedule(room, sockets.size);
      return;
    }
    if (result.fault)
      console.error(`Room ${room.code}: game dropped after an engine error`, result.fault);
    if (conn) for (const reply of result.replies) send(conn, reply);
    const next = result.room;
    if (next === null) {
      for (const socket of sockets.values()) socket.close(CloseCode.roomGone, "room_expired");
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }
    if (result.changed) {
      this.ctx.storage.kv.put(ROOM_KEY, next);
      // Each seat gets its own projection; full state never crosses the wire.
      for (const seat of next.seats) {
        const socket = seat.socketId === null ? undefined : sockets.get(seat.socketId);
        if (socket) send(socket, projectRoom(next, seat.playerId, registry, now));
      }
    } else if (result.syncSelf && conn && input.kind === "message") {
      const seat = next.seats.find((candidate) => candidate.socketId === input.socketId);
      if (seat) send(conn, projectRoom(next, seat.playerId, registry, now));
    }
    for (const close of result.closes) sockets.get(close.socketId)?.close(close.code, close.reason);
    await this.schedule(next, sockets.size);
  }

  /** Arms one alarm for the earliest room timer, or the heartbeat sweep while sockets exist. */
  private async schedule(room: RoomState, socketCount: number): Promise<void> {
    const now = Date.now();
    const roomAlarm = nextRoomAlarm(room, registry, now);
    const target = socketCount > 0 ? Math.min(roomAlarm, now + SWEEP_INTERVAL_MS) : roomAlarm;
    const current = await this.ctx.storage.getAlarm();
    if (current === null || target < current) await this.ctx.storage.setAlarm(target);
  }

  private async scheduleUnknownRoom(): Promise<void> {
    await this.ctx.storage.deleteAll();
    this.ctx.storage.kv.put(UNKNOWN_ROOM_KEY, Date.now() + UNKNOWN_ROOM_CLOSE_MS);
    const target = this.ctx.storage.kv.get<number>(UNKNOWN_ROOM_KEY) ?? Date.now();
    const current = await this.ctx.storage.getAlarm();
    if (current === null || target < current) {
      await this.ctx.storage.setAlarm(target);
    }
  }

  private async rejectUnknownRoom(conn: Connection): Promise<void> {
    await this.scheduleUnknownRoom();
    conn.close(CloseCode.roomGone, "room_not_found");
  }
}
