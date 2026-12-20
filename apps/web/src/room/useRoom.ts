import { isTerminalClose, RoomClient } from "./client.ts";
import type { RoomClientState, SocketFactory } from "./client.ts";
import { PartySocket } from "partysocket";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isAvatarConfirmed, loadProfile, seatStore } from "../lib/storage.ts";

export const partySocketFactory: SocketFactory = (code, handlers) => {
  const socket = new PartySocket({
    host: location.host,
    party: "room-server",
    room: code,
    minReconnectionDelay: 500,
    reconnectionDelayGrowFactor: 1.5,
    maxReconnectionDelay: 8_000,
    connectionTimeout: 6_000,
    shouldReconnectOnClose: (event) => !isTerminalClose(event.code),
  });
  socket.addEventListener("open", () => {
    handlers.open();
  });
  socket.addEventListener("message", (event: MessageEvent) => {
    if (typeof event.data === "string") handlers.message(event.data);
  });
  socket.addEventListener("close", (event: CloseEvent) => {
    handlers.close(event.code);
  });
  return {
    isOpen: () => socket.readyState === WebSocket.OPEN,
    send: (data) => {
      socket.send(data);
    },
    reconnect: () => {
      socket.reconnect();
    },
    close: () => {
      socket.close();
    },
  };
};

/** One room connection per mounted room screen; key the caller by room code. */
export function useRoom(code: string): [RoomClientState, RoomClient] {
  const [client] = useState(() => {
    const profile = loadProfile();
    const confirmed = profile !== null && isAvatarConfirmed();
    return new RoomClient(
      code,
      partySocketFactory,
      seatStore,
      confirmed,
      confirmed ? profile : null,
    );
  });
  useEffect(() => {
    client.start();
    function foreground() {
      if (document.visibilityState === "visible") client.foreground();
    }
    document.addEventListener("visibilitychange", foreground);
    window.addEventListener("online", foreground);
    window.addEventListener("pageshow", foreground);
    return () => {
      document.removeEventListener("visibilitychange", foreground);
      window.removeEventListener("online", foreground);
      window.removeEventListener("pageshow", foreground);
      client.stop();
    };
  }, [client]);
  const state = useSyncExternalStore(client.subscribe, client.getState);
  return [state, client];
}
