import { PlayerProfile } from "@mwp/core";
import type { HostCommand, JsonValue, RoomClientMessage, RoomSnapshot } from "@mwp/core";
import { AvatarRing, MascotFrame } from "@mwp/ui";
import { Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ProfileFields } from "../components/ProfileFields.tsx";
import { button, RoomFrame } from "../components/RoomFrame.tsx";
import { StatusPill } from "../components/StatusPill.tsx";
import { Toasts } from "../components/Toasts.tsx";
import type { ToastItem } from "../components/Toasts.tsx";
import { findGame } from "../games/catalog.ts";
import { consumeAutoJoin, navigate } from "../lib/router.ts";
import { useScreenSound, useSound } from "../lib/sound.tsx";
import { confirmAvatar, isAvatarConfirmed, loadProfile, saveProfile } from "../lib/storage.ts";
import { describeError, describeNotice } from "../lib/text.ts";
import type { RoomError } from "../room/client.ts";
import { useRoom } from "../room/useRoom.ts";
import { useWakeLock } from "../room/useWakeLock.ts";
import { Lobby } from "./Lobby.tsx";
import { RoomMenu } from "./RoomMenu.tsx";

function home() {
  navigate("/");
}

function Notice({
  code,
  title,
  body,
  children,
}: {
  code: string;
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <RoomFrame code={code}>
      <section className="grid flex-1 content-center justify-items-center gap-3 text-center">
        <MascotFrame mood="thinking" />
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="text-muted">{body}</p>
      </section>
      <div className="grid gap-2">{children}</div>
    </RoomFrame>
  );
}

function JoinCard({
  code,
  error,
  onJoin,
}: {
  code: string;
  error: RoomError | null;
  onJoin: (profile: PlayerProfile) => void;
}) {
  const sound = useSound();
  const [savedProfile] = useState(() => loadProfile());
  const [profile, setProfile] = useState<PlayerProfile>(
    () => savedProfile ?? { nickname: "", avatarSeed: crypto.randomUUID() },
  );
  const [avatarConfirmed, setAvatarConfirmed] = useState(
    savedProfile !== null && isAvatarConfirmed(),
  );
  const parsed = PlayerProfile.safeParse(profile);
  const identityReady = parsed.success && avatarConfirmed;
  return (
    <RoomFrame code={code}>
      <section className="grid gap-4 rounded-2xl border border-white/10 bg-panel p-4">
        <h1 className="text-center text-xl font-bold">Join the table</h1>
        <ProfileFields
          profile={profile}
          onChange={setProfile}
          avatarConfirmed={avatarConfirmed}
          onAvatarConfirmed={() => {
            confirmAvatar();
            setAvatarConfirmed(true);
          }}
        />
      </section>
      {identityReady && (
        <div className="mt-auto grid gap-2">
          <p role="alert" className="min-h-5 text-center text-sm text-alert-coral">
            {error && describeError(error.reason, error.detail)}
          </p>
          <button
            type="button"
            data-sound-handled
            className={button.primary}
            onClick={() => {
              sound.unlock();
              void sound.play("tap");
              saveProfile(parsed.data);
              onJoin(parsed.data);
            }}
          >
            Join room
          </button>
          <button type="button" className={button.quiet} onClick={home}>
            Back home
          </button>
        </div>
      )}
    </RoomFrame>
  );
}

function Spectating({ snapshot }: { snapshot: RoomSnapshot }) {
  const players = snapshot.players
    .filter((player) => player.inGame)
    .map((player) => ({
      id: player.playerId,
      name: player.nickname,
      avatarSeed: player.avatarSeed,
      connected: player.connected,
    }));
  return (
    <section className="grid flex-1 content-center gap-4 text-center">
      <h1 className="text-xl font-bold">Game in progress</h1>
      <p className="text-muted">You're in the next round. Hang tight.</p>
      <AvatarRing players={players} />
    </section>
  );
}

function GameArea({
  snapshot,
  clockOffsetMs,
  act,
  command,
}: {
  snapshot: RoomSnapshot;
  clockOffsetMs: number;
  act: (action: JsonValue) => void;
  command: (action: HostCommand) => void;
}) {
  const game = snapshot.game;
  if (!game) return null;
  const entry = findGame(game.id);
  if (!entry) {
    return (
      <section className="grid flex-1 content-center justify-items-center gap-3 text-center">
        <h1 className="text-xl font-bold">Update needed</h1>
        <p className="text-muted">This game is newer than your app.</p>
        <button
          type="button"
          className={button.primary}
          onClick={() => {
            location.reload();
          }}
        >
          Reload
        </button>
      </section>
    );
  }
  if (!game.players.includes(snapshot.selfId)) return <Spectating snapshot={snapshot} />;
  const { Stage } = entry;
  return (
    <Suspense fallback={<p className="grid flex-1 place-items-center text-muted">Loading…</p>}>
      <Stage
        snapshot={snapshot}
        game={game}
        isHost={snapshot.hostId === snapshot.selfId}
        clockOffsetMs={clockOffsetMs}
        act={act}
        command={command}
      />
    </Suspense>
  );
}

export function RoomScreen({ code, autoJoin }: { code: string; autoJoin: boolean }) {
  const [state, client] = useRoom(code);
  const [menu, setMenu] = useState(false);
  const [offlineTap, setOfflineTap] = useState(0);
  const { snapshot, status, ended, seat, error, notice } = state;
  const gameSeq = snapshot?.game?.seq;
  const screen = ended
    ? `ended:${ended}`
    : seat === "needs_join"
      ? "join"
      : snapshot
        ? snapshot.game
          ? "game"
          : "lobby"
        : null;
  useScreenSound(screen);
  const [shouldAutoJoin] = useState(() => autoJoin && seat === "needs_join");
  useWakeLock(snapshot?.game !== null && snapshot?.game !== undefined && !snapshot.game.over);

  const autoJoined = useRef(false);
  useEffect(() => {
    if (
      !shouldAutoJoin ||
      autoJoined.current ||
      seat !== "needs_join" ||
      ended !== null ||
      error !== null
    )
      return;
    const profile = loadProfile();
    if (!profile || !isAvatarConfirmed()) return;
    autoJoined.current = true;
    consumeAutoJoin();
    client.join(profile);
  }, [shouldAutoJoin, seat, ended, error, client]);

  useEffect(() => {
    if (ended === "left") home();
  }, [ended]);

  function send(message: RoomClientMessage) {
    if (!client.send(message)) setOfflineTap((count) => count + 1);
  }

  if (ended === "room_gone") {
    return (
      <Notice code={code} title="This room has closed" body="Start a new room from home.">
        <button type="button" className={button.primary} onClick={home}>
          Back home
        </button>
      </Notice>
    );
  }
  if (ended === "replaced") {
    return (
      <Notice code={code} title="Open somewhere else" body="This seat is in use in another tab.">
        <button
          type="button"
          className={button.primary}
          onClick={() => {
            client.retry();
          }}
        >
          Use this tab
        </button>
        <button type="button" className={button.quiet} onClick={home}>
          Back home
        </button>
      </Notice>
    );
  }
  if (ended === "kicked" || ended === "left") {
    if (ended === "left") return null;
    return (
      <Notice code={code} title="The host removed you" body="You can join again any time.">
        <button
          type="button"
          className={button.primary}
          onClick={() => {
            client.retry();
          }}
        >
          Join again
        </button>
        <button type="button" className={button.quiet} onClick={home}>
          Back home
        </button>
      </Notice>
    );
  }
  if (seat === "needs_join") {
    return (
      <JoinCard
        code={code}
        error={error}
        onJoin={(profile) => {
          client.join(profile);
        }}
      />
    );
  }
  if (!snapshot) {
    return (
      <RoomFrame code={code}>
        <p role="status" className="grid flex-1 place-items-center text-muted">
          {status === "reconnecting" ? "Reconnecting…" : "Connecting…"}
        </p>
        <button type="button" className={button.quiet} onClick={home}>
          Back home
        </button>
      </RoomFrame>
    );
  }

  const self = snapshot.players.find((player) => player.playerId === snapshot.selfId);
  const toasts: ToastItem[] = [];
  if (notice)
    toasts.push({ key: `n${notice.seq}`, text: describeNotice(notice, self?.nickname ?? null) });
  if (error) toasts.push({ key: `e${error.id}`, text: describeError(error.reason, error.detail) });
  if (offlineTap > 0) {
    toasts.push({ key: `o${offlineTap}`, text: "You're offline. Try again in a moment." });
  }
  const openMenu = () => {
    setMenu(true);
  };

  return (
    <>
      {snapshot.game ? (
        <RoomFrame code={code} onMenu={openMenu}>
          <GameArea
            snapshot={snapshot}
            clockOffsetMs={state.clockOffsetMs}
            act={(action) => {
              if (gameSeq === undefined) return;
              send({ type: "GAME_ACTION", seq: gameSeq, action });
            }}
            command={(action) => {
              send({ type: "HOST_COMMAND", action });
            }}
          />
        </RoomFrame>
      ) : (
        <Lobby snapshot={snapshot} send={send} onMenu={openMenu} />
      )}
      <RoomMenu
        open={menu}
        snapshot={snapshot}
        send={send}
        leaving={state.leaving}
        onClose={() => {
          setMenu(false);
        }}
        onLeave={() => {
          if (!client.leave()) setOfflineTap((count) => count + 1);
        }}
      />
      <Toasts items={toasts} />
      <StatusPill visible={status !== "online"} />
    </>
  );
}
