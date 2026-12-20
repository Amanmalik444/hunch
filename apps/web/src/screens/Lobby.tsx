import type { RoomClientMessage, RoomSnapshot } from "@mwp/core";
import { AvatarRing, BottomActionBar, HostDrawer } from "@mwp/ui";
import type { TablePlayer } from "@mwp/ui";
import { CheckIcon, InfoIcon, LinkIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { button, RoomFrame } from "../components/RoomFrame.tsx";
import { catalog, findGame } from "../games/catalog.ts";
import type { ClientGame } from "../games/catalog.ts";
import { roomUrl } from "../lib/router.ts";
import { useSound } from "../lib/sound.tsx";

function InviteRow({ code }: { code: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const url = roomUrl(code);
  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => {
      setCopied(null);
    }, 2_000);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);
  const invite = `Join my table on Islamic Dessert: ${url}`;
  return (
    <div className="grid shrink-0 grid-cols-2 gap-2">
      <button
        type="button"
        className="flex min-h-touch items-center justify-center gap-2 rounded-xl border border-muted bg-panel px-3 text-sm font-semibold"
        onClick={() => {
          navigator.clipboard.writeText(url).then(
            () => {
              setCopied(true);
            },
            () => {
              setCopied(false);
            },
          );
        }}
      >
        {copied ? (
          <CheckIcon size={18} aria-hidden="true" />
        ) : (
          <LinkIcon size={18} aria-hidden="true" />
        )}
        {copied === null ? "Copy link" : copied ? "Copied" : "Copy failed"}
      </button>
      <a
        className="flex min-h-touch items-center justify-center gap-2 rounded-xl bg-whatsapp px-3 text-sm font-semibold text-ink"
        href={`https://wa.me/?text=${encodeURIComponent(invite)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <WhatsappLogoIcon size={18} weight="fill" aria-hidden="true" />
        WhatsApp
      </a>
    </div>
  );
}

function GameCard({
  game,
  selected,
  onSelect,
}: {
  game: ClientGame;
  selected: boolean;
  onSelect: (() => void) | null;
}) {
  const { meta } = game;
  const className = `relative isolate grid w-[72%] shrink-0 snap-start content-start gap-1 overflow-hidden rounded-2xl border-2 bg-panel p-3 text-left ${
    selected ? "border-ivory" : "border-transparent"
  }`;
  const body = (
    <span className="relative isolate grid gap-1">
      {game.art && (
        <img
          src={game.art}
          alt=""
          aria-hidden="true"
          data-testid={`${meta.id}-lobby-art`}
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-25"
        />
      )}
      <span className="flex items-center justify-between gap-2 text-lg font-bold">
        {meta.name}
        {selected && <CheckIcon size={18} weight="bold" aria-hidden="true" />}
      </span>
      <span className="line-clamp-2 text-sm text-muted">{meta.tagline}</span>
      <span className="text-xs">
        {meta.minPlayers}–{meta.maxPlayers} players · {meta.minutes[0]}–{meta.minutes[1]} min
      </span>
    </span>
  );
  if (!onSelect) {
    return (
      <div className={className} aria-current={selected ? "true" : undefined}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      data-sound-handled
      className={className}
      aria-pressed={selected}
      onClick={onSelect}
    >
      {body}
    </button>
  );
}

export function Lobby({
  snapshot,
  send,
  onMenu,
}: {
  snapshot: RoomSnapshot;
  send: (message: RoomClientMessage) => void;
  onMenu: () => void;
}) {
  const sound = useSound();
  const [details, setDetails] = useState(false);
  const isHost = snapshot.hostId === snapshot.selfId;
  const self = snapshot.players.find((player) => player.playerId === snapshot.selfId);
  const selected = findGame(snapshot.selectedGameId);
  const count = snapshot.players.length;
  const readyCount = snapshot.players.filter((player) => player.ready).length;
  const fits =
    selected !== undefined &&
    count >= selected.meta.minPlayers &&
    count <= selected.meta.maxPlayers;
  const players: TablePlayer[] = snapshot.players.map((player) => ({
    id: player.playerId,
    name: player.nickname,
    avatarSeed: player.avatarSeed,
    connected: player.connected,
    submitted: player.ready,
    host: player.playerId === snapshot.hostId,
    status: [
      player.playerId === snapshot.selfId ? "You" : null,
      player.connected ? (player.ready ? "Ready" : "Here") : "Away",
    ]
      .filter((part) => part !== null)
      .join(" · "),
  }));
  const Settings = selected?.Settings;

  return (
    <RoomFrame code={snapshot.code} onMenu={onMenu}>
      <InviteRow code={snapshot.code} />
      <section aria-labelledby="players-title" className="min-h-0 flex-1 overflow-y-auto">
        <h2 id="players-title" className="mb-2 flex justify-between text-sm text-muted">
          <span>Players ({count})</span>
          <span>
            {readyCount}/{count} ready
          </span>
        </h2>
        <AvatarRing players={players} />
      </section>
      <section aria-labelledby="games-title" className="grid shrink-0 gap-2">
        <h2 id="games-title" className="text-sm text-muted">
          {isHost ? "Pick a game" : "The host picks the game"}
        </h2>
        {catalog.length === 0 ? (
          <p className="rounded-2xl bg-panel p-3 text-sm text-muted">Games are on the way.</p>
        ) : (
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
            {catalog.map((game) => (
              <GameCard
                key={game.meta.id}
                game={game}
                selected={game.meta.id === snapshot.selectedGameId}
                onSelect={
                  isHost
                    ? () => {
                        void sound.play("tap");
                        send({ type: "SELECT_GAME", gameId: game.meta.id });
                      }
                    : null
                }
              />
            ))}
          </div>
        )}
        {selected && (
          <button
            type="button"
            className="flex min-h-touch items-center justify-center gap-2 rounded-xl border border-muted text-sm font-semibold"
            onClick={() => {
              setDetails(true);
            }}
          >
            <InfoIcon size={18} aria-hidden="true" />
            {isHost ? "How to play · Settings" : "How to play"}
          </button>
        )}
      </section>
      <BottomActionBar>
        <button
          type="button"
          data-sound-handled
          className={button.secondary}
          aria-pressed={self?.ready ?? false}
          onClick={() => {
            sound.unlock();
            void sound.play(self?.ready ? "tap" : "voteLock");
            send({ type: "SET_READY", ready: !(self?.ready ?? false) });
          }}
        >
          {self?.ready ? "Ready ✓" : "I'm ready"}
        </button>
        {isHost ? (
          <button
            type="button"
            data-sound-handled
            className={button.primary}
            disabled={!fits}
            onClick={() => {
              sound.unlock();
              void sound.play("cardFlip");
              send({ type: "START_GAME" });
            }}
          >
            {!selected
              ? "Pick a game"
              : fits
                ? "Start"
                : `Needs ${selected.meta.minPlayers}–${selected.meta.maxPlayers}`}
          </button>
        ) : (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            Waiting for the host…
          </p>
        )}
      </BottomActionBar>
      {selected && (
        <HostDrawer
          open={details}
          title={selected.meta.name}
          onClose={() => {
            setDetails(false);
          }}
        >
          <div className="grid max-h-[70dvh] gap-4 overflow-y-auto pt-2">
            <ol className="grid list-decimal gap-1 pl-5 text-sm">
              {selected.howTo.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            {Settings && (
              <Settings
                config={snapshot.config}
                isHost={isHost}
                playerCount={count}
                update={(config) => {
                  send({ type: "UPDATE_CONFIG", config });
                }}
              />
            )}
          </div>
        </HostDrawer>
      )}
    </RoomFrame>
  );
}
