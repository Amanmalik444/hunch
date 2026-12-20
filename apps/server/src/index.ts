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

export { CreationLimiter } from "./creation-limiter.ts";
export { RoomServer } from "./room-server.ts";

const ROOM_PATH = /^\/parties\/room-server\/([^/]+)$/;
const MAX_CREATE_BODY_BYTES = 4_096;

class RequestBodyTooLarge extends Error {}

async function readLimitedText(request: Request): Promise<string> {
  if (request.body === null) return "";
  const reader = request.body.getReader() as ReadableStreamDefaultReader<Uint8Array>;
  const chunks: Uint8Array[] = [];
  let length = 0;
  let read = await reader.read();
  while (!read.done) {
    length += read.value.byteLength;
    if (length > MAX_CREATE_BODY_BYTES) {
      await reader.cancel();
      throw new RequestBodyTooLarge();
    }
    chunks.push(read.value);
    read = await reader.read();
  }
  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

async function ipFingerprint(request: Request, url: URL): Promise<string | null> {
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return null;
  const ip = request.headers.get("cf-connecting-ip");
  if (ip === null) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
}

function browserOriginAllowed(request: Request, url: URL): boolean {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") return false;
  return origin === null || origin === url.origin;
}

function unknownRoomResponse(): Response {
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();
  server.close(4004, "room_not_found");
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, ts: Date.now() });
    }
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      if (!browserOriginAllowed(request, url)) {
        return Response.json({ error: "invalid_origin" }, { status: 403 });
      }
      const announced = Number(request.headers.get("content-length"));
      if (Number.isFinite(announced) && announced > MAX_CREATE_BODY_BYTES) {
        return Response.json({ error: "payload_too_large" }, { status: 413 });
      }
      const fingerprint = await ipFingerprint(request, url);
      if (fingerprint !== null) {
        const limiter = env.CreationLimiter.get(env.CreationLimiter.idFromName(fingerprint));
        const decision = await limiter.allow(Date.now());
        if (!decision.allowed) {
          return Response.json(
            { error: "rate_limited" },
            {
              status: 429,
              headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
            },
          );
        }
      }
      let body: unknown;
      try {
        body = JSON.parse(await readLimitedText(request));
      } catch (error) {
        if (error instanceof RequestBodyTooLarge) {
          return Response.json({ error: "payload_too_large" }, { status: 413 });
        }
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
      const stub = await getServerByName(env.RoomServer, room);
      if ((await stub.roomStatus()) === null) return unknownRoomResponse();
      return (
        (await routePartykitRequest(request, env)) ?? new Response("Not found", { status: 404 })
      );
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
