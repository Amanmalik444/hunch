import type { HostCommand, PublicPlayer, RoomClientMessage, RoomSnapshot } from "@mwp/core";
import { avatarUri, HostDrawer } from "@mwp/ui";
import { useMemo, useState } from "react";
import { catalog } from "../games/catalog.ts";

const row = "min-h-touch rounded-xl border border-muted bg-felt px-3 text-sm font-semibold";

function PlayerControls({
  player,
  confirming,
  onTransfer,
  onKick,
}: {
  player: PublicPlayer;
  confirming: boolean;
  onTransfer: () => void;
  onKick: () => void;
}) {
  const image = useMemo(() => avatarUri(player.avatarSeed), [player.avatarSeed]);
  return (
    <li className="flex items-center gap-2">
      <img src={image} alt="" className="size-10 rounded-full" width={40} height={40} />
      <span className="min-w-0 flex-1 truncate">
        {player.nickname}
        {!player.connected && <span className="text-muted"> · away</span>}
      </span>
      <button type="button" className={row} onClick={onTransfer}>
        Make host
      </button>
      <button
        type="button"
        className={`${row} ${confirming ? "border-alert-coral text-alert-coral" : ""}`}
        onClick={onKick}
      >
        {confirming ? "Confirm" : "Remove"}
      </button>
    </li>
  );
}

export function RoomMenu({
  open,
  snapshot,
  send,
  leaving,
  onClose,
  onLeave,
}: {
  open: boolean;
  snapshot: RoomSnapshot;
  send: (message: RoomClientMessage) => void;
  leaving: boolean;
  onClose: () => void;
  onLeave: () => void;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const isHost = snapshot.hostId === snapshot.selfId;
  const others = snapshot.players.filter((player) => player.playerId !== snapshot.selfId);
  const game = snapshot.game;
  function close() {
    setConfirm(null);
    onClose();
  }
  function host(action: HostCommand, done = true) {
    send({ type: "HOST_COMMAND", action });
    if (done) close();
  }
  return (
    <HostDrawer open={open} title={isHost ? "Host controls" : "Room"} onClose={close}>
      <div className="grid max-h-[70dvh] gap-4 overflow-y-auto pt-3">
        {isHost && game && (
          <section className="grid gap-2" aria-label="This game">
            {!game.over && (
              <button
                type="button"
                className={row}
                onClick={() => {
                  host({ command: "FORCE_NEXT_PHASE", seq: game.seq, phase: game.phase });
                }}
              >
                Skip to the next phase
              </button>
            )}
            <button
              type="button"
              className={row}
              onClick={() => {
                host({ command: "PLAY_AGAIN", seq: game.seq });
              }}
            >
              Play again
            </button>
            <button
              type="button"
              className={row}
              onClick={() => {
                host({ command: "RESET_TO_LOBBY", seq: game.seq });
              }}
            >
              Back to the lobby
            </button>
            {catalog
              .filter((entry) => entry.meta.id !== game.id)
              .map((entry) => (
                <button
                  key={entry.meta.id}
                  type="button"
                  className={row}
                  onClick={() => {
                    host({ command: "SWITCH_GAME", seq: game.seq, gameId: entry.meta.id });
                  }}
                >
                  Switch to {entry.meta.name}
                </button>
              ))}
          </section>
        )}
        {isHost && others.length > 0 && (
          <section aria-labelledby="menu-players" className="grid gap-2">
            <h3 id="menu-players" className="text-sm text-muted">
              Players
            </h3>
            <ul className="grid gap-2">
              {others.map((player) => {
                const key = `kick:${player.playerId}`;
                return (
                  <PlayerControls
                    key={player.playerId}
                    player={player}
                    confirming={confirm === key}
                    onTransfer={() => {
                      host({ command: "TRANSFER_HOST", playerId: player.playerId });
                    }}
                    onKick={() => {
                      if (confirm !== key) {
                        setConfirm(key);
                        return;
                      }
                      setConfirm(null);
                      host({ command: "KICK_PLAYER", playerId: player.playerId }, false);
                    }}
                  />
                );
              })}
            </ul>
          </section>
        )}
        <button
          type="button"
          className={`${row} ${confirm === "leave" ? "border-alert-coral text-alert-coral" : ""}`}
          disabled={leaving}
          onClick={() => {
            if (confirm === "leave") onLeave();
            else setConfirm("leave");
          }}
        >
          {leaving ? "Leaving…" : confirm === "leave" ? "Tap again to leave" : "Leave room"}
        </button>
      </div>
    </HostDrawer>
  );
}
