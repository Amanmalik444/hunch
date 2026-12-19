import { MAX_MESSAGE_BYTES, PingClientMessage, type PingServerMessage } from "@mwp/core";
import { Server, type Connection, type WSMessage } from "partyserver";

function send(conn: Connection, message: PingServerMessage): void {
  conn.send(JSON.stringify(message));
}

function parseClientMessage(raw: WSMessage): PingClientMessage | null {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_BYTES) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = PingClientMessage.safeParse(json);
  return result.success ? result.data : null;
}

export class RoomServer extends Server<Env> {
  static override options = { hibernate: true };

  override onConnect(): void {
    this.sendPresence();
  }

  override onMessage(conn: Connection, raw: WSMessage): void {
    const message = parseClientMessage(raw);
    if (!message) {
      send(conn, { type: "ERROR", reason: "invalid_message" });
      return;
    }
    send(conn, { type: "PONG", sentAt: message.sentAt, serverTime: Date.now() });
  }

  override onClose(conn: Connection): void {
    this.sendPresence(conn.id);
  }

  // Sends to each socket individually; later phases project game state per player here.
  private sendPresence(excludeId?: string): void {
    const open = [...this.getConnections()].filter((c) => c.id !== excludeId);
    for (const conn of open) send(conn, { type: "PRESENCE", connections: open.length });
  }
}
