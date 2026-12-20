import { RoomCode, RoomSession, roomAlphabet } from "@mwp/core";
import { getServerByName, routePartykitRequest } from "partyserver";

function randomCode(): string {
  let code = "";
  const cutoff = 256 - (256 % roomAlphabet.length);
  while (code.length < 4) {
    for (const value of crypto.getRandomValues(new Uint8Array(8))) {
      if (value < cutoff) code += roomAlphabet.charAt(value % roomAlphabet.length);
      if (code.length === 4) break;
    }
  }
  return code;
}

export { RoomServer } from "./room-server.ts";

const ROOM_PATH = /^\/parties\/room-server\/([^/]+)$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, ts: Date.now() });
    }
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "invalid_profile" }, { status: 400 });
      }
      const parsed = RoomSession.safeParse(body);
      if (!parsed.success) return Response.json({ error: "invalid_profile" }, { status: 400 });
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomCode();
        const room = await getServerByName(env.RoomServer, code);
        if (await room.createRoom(parsed.data)) return Response.json({ code }, { status: 201 });
      }
      return Response.json({ error: "codes_unavailable" }, { status: 503 });
    }
    const statusCode = /^\/api\/rooms\/([^/]+)$/.exec(url.pathname)?.[1];
    if (request.method === "GET" && statusCode !== undefined) {
      if (!RoomCode.safeParse(statusCode).success)
        return new Response("Not found", { status: 404 });
      const room = await getServerByName(env.RoomServer, statusCode);
      const status = await room.roomStatus();
      return status ? Response.json(status) : new Response("Not found", { status: 404 });
    }
    // Only valid room codes may address a Durable Object, and only over WebSocket.
    const room = ROOM_PATH.exec(url.pathname)?.[1];
    if (room !== undefined) {
      if (!RoomCode.safeParse(room).success) return new Response("Not found", { status: 404 });
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }
      return (
        (await routePartykitRequest(request, env)) ?? new Response("Not found", { status: 404 })
      );
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
