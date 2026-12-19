import { PingServerMessage } from "@mwp/core";
import usePartySocket from "partysocket/react";
import { useState } from "react";

type Status = "connecting" | "connected" | "reconnecting";

const STATUS_LABEL: Record<Status, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
};

// Phase 0 throwaway: proves HTTPS + WSS on workers.dev for the 2-phone gate.
export function App() {
  const [status, setStatus] = useState<Status>("connecting");
  const [connections, setConnections] = useState(0);
  const [rttMs, setRttMs] = useState<number | null>(null);

  const socket = usePartySocket({
    party: "room-server",
    room: "PING",
    onOpen: () => {
      setStatus("connected");
    },
    onClose: () => {
      setStatus("reconnecting");
    },
    onMessage: (event: MessageEvent) => {
      if (typeof event.data !== "string") return;
      const parsed = PingServerMessage.safeParse(JSON.parse(event.data));
      if (!parsed.success) return;
      const message = parsed.data;
      if (message.type === "PONG") setRttMs(Math.round(performance.now() - message.sentAt));
      if (message.type === "PRESENCE") setConnections(message.connections);
    },
  });

  const ping = () => {
    socket.send(JSON.stringify({ type: "PING", sentAt: performance.now() }));
  };

  const connected = status === "connected";

  return (
    <main className="mx-auto flex h-dvh max-w-[430px] flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header>
        <p className="text-sm tracking-widest text-muted uppercase">Mobile Web Party</p>
        <h1 className="mt-1 text-2xl font-semibold">Ping Room</h1>
      </header>

      <section className="mt-6 flex flex-1 flex-col gap-4">
        <div className="rounded-2xl border border-white/10 bg-panel p-5" aria-live="polite">
          <p className="flex items-center gap-2 text-lg">
            <span
              aria-hidden="true"
              className={`size-3 rounded-full ${connected ? "bg-ok" : "animate-pulse bg-warn"}`}
            />
            {STATUS_LABEL[status]}
          </p>
          <p className="mt-3 text-muted">
            Devices in room: <span className="text-text">{connections}</span>
          </p>
          <p className="mt-1 text-muted">
            Round trip: <span className="text-text">{rttMs === null ? "—" : `${rttMs} ms`}</span>
          </p>
        </div>
      </section>

      <button
        type="button"
        onClick={ping}
        disabled={!connected}
        className="min-h-14 w-full rounded-2xl bg-ivory text-lg font-semibold text-ink transition-transform active:scale-[0.97] disabled:opacity-50"
      >
        Ping
      </button>
    </main>
  );
}
