import { PlayerProfile, roomAlphabet } from "@mwp/core";
import { PlusCircleIcon } from "@phosphor-icons/react";
import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ProfileFields } from "../components/ProfileFields.tsx";
import { roadmap } from "../games/catalog.ts";
import { createRoom, CreateRoomError, getRoomStatus } from "../lib/api.ts";
import type { RoomStatus } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { useSound } from "../lib/sound.tsx";
import {
  confirmAvatar,
  isAvatarConfirmed,
  loadProfile,
  recentRoomCodes,
  saveProfile,
} from "../lib/storage.ts";

const primary =
  "flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-wool-gold px-4 text-lg font-black text-ink shadow-[0_6px_0_rgb(0_0_0/0.35)] transition-transform active:translate-y-1 active:shadow-none disabled:opacity-50";
const spring = { type: "spring", stiffness: 340, damping: 24 } as const;
const notCodeLetter = new RegExp(`[^${roomAlphabet}]`, "g");

function cleanCode(value: string): string {
  return value.toUpperCase().replace(notCodeLetter, "").slice(0, 4);
}

function GameLineup() {
  return (
    <section className="grid min-h-0 gap-2" aria-labelledby="lineup-title">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-widest text-wool-gold uppercase">
            The table ahead
          </p>
          <h2 id="lineup-title" className="font-black">
            All games
          </h2>
        </div>
        <p className="text-xs text-muted">{roadmap.length} titles</p>
      </div>
      <ul
        className="grid h-60 gap-2 overflow-y-auto pr-1 overscroll-contain"
        aria-label="Live and upcoming games"
      >
        {roadmap.map((game) => (
          <li key={game.id}>
            <article
              className={`relative isolate grid min-h-14 content-between overflow-hidden rounded-xl border px-3 py-2 ${game.accent}`}
            >
              {game.art && (
                <img
                  src={game.art}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-25"
                />
              )}
              <div className="flex items-start justify-between gap-2">
                <h3 className="min-w-0 text-sm font-black">{game.name}</h3>
                <span
                  className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black tracking-wide uppercase ${
                    game.status === "live"
                      ? "bg-ok text-ink"
                      : "border border-white/20 bg-felt/80 text-muted"
                  }`}
                >
                  {game.status === "live" ? "Live" : "Coming"}
                </span>
              </div>
              <div>
                <p className="line-clamp-1 text-xs font-medium text-text">{game.tagline}</p>
                <p className="mt-1 text-[11px] text-muted">
                  {game.players} players
                  {game.minutes ? ` · ${game.minutes}` : ""}
                </p>
              </div>
            </article>
          </li>
        ))}
      </ul>
      <p className="sr-only">Scroll vertically to view every live and upcoming game.</p>
    </section>
  );
}

function RecentRoomDialog({ room, onClose }: { room: RoomStatus; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const host = room.hostName ?? "the host";
  return (
    <dialog
      ref={dialog}
      className="fixed inset-x-5 top-1/2 mx-auto w-[calc(100%-2.5rem)] max-w-sm -translate-y-1/2 rounded-2xl border border-white/15 bg-panel p-4 text-text backdrop:bg-black/70"
      aria-labelledby="recent-room-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <p className="text-[11px] font-bold tracking-widest text-wool-gold uppercase">
        Table still open
      </p>
      <h2 id="recent-room-title" className="mt-1 text-xl font-black">
        Room {room.code} is waiting for you
      </h2>
      <p className="mt-2 text-sm text-muted">
        {host} is hosting with {room.playerCount} {room.playerCount === 1 ? "player" : "players"}.
        Rejoin the same table?
      </p>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          className="min-h-touch flex-1 rounded-xl border border-muted font-semibold"
          onClick={onClose}
        >
          Not now
        </button>
        <button
          type="button"
          className="min-h-touch flex-1 rounded-xl bg-wool-gold font-black text-ink"
          onClick={() => {
            navigate(`/r/${room.code}`, { autoJoin: true });
          }}
        >
          Rejoin {room.code}
        </button>
      </div>
    </dialog>
  );
}

export function Landing() {
  const sound = useSound();
  const [savedProfile] = useState(() => loadProfile());
  const [profile, setProfile] = useState<PlayerProfile>(
    () => savedProfile ?? { nickname: "", avatarSeed: crypto.randomUUID() },
  );
  const [avatarConfirmed, setAvatarConfirmed] = useState(
    savedProfile !== null && isAvatarConfirmed(),
  );
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentRoom, setRecentRoom] = useState<RoomStatus | null>(null);
  const [dismissedRoom, setDismissedRoom] = useState<string | null>(null);
  const parsed = PlayerProfile.safeParse(profile);
  const identityReady = parsed.success && avatarConfirmed;

  useEffect(() => {
    if (!identityReady || recentRoom !== null) return;
    let live = true;
    const codes = recentRoomCodes(3).filter((code) => code !== dismissedRoom);
    if (codes.length === 0) return;
    void Promise.all(codes.map(async (code) => getRoomStatus(code)))
      .then((rooms) => {
        if (!live) return;
        const active = rooms.find((room) => room !== null);
        if (active) setRecentRoom(active);
      })
      .catch((caught: unknown) => {
        console.warn("Could not check recent rooms", caught);
      });
    return () => {
      live = false;
    };
  }, [dismissedRoom, identityReady, recentRoom]);

  function ready(): PlayerProfile | null {
    if (!avatarConfirmed) {
      setError("Choose a face first.");
      return null;
    }
    if (!parsed.success) {
      setError("Add your name first.");
      return null;
    }
    sound.unlock();
    saveProfile(parsed.data);
    return parsed.data;
  }

  async function create() {
    const player = ready();
    if (!player || busy) return;
    setBusy(true);
    setError(null);
    try {
      const room = await createRoom(player);
      void sound.play("cardFlip");
      navigate(`/r/${room}`);
    } catch (caught) {
      setError(caught instanceof CreateRoomError ? caught.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex h-dvh max-w-[430px] flex-col gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,var(--color-panel),var(--color-felt)_65%)] px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex min-h-touch shrink-0 items-center pr-14">
        <h1 className="text-2xl leading-none font-black tracking-tight">
          <span className="text-wool-gold">Islamic</span> Dessert <span aria-hidden="true">🥧</span>
          <span className="mt-1 block text-sm font-medium tracking-normal text-muted">
            Party games for the call
          </span>
        </h1>
      </header>

      {recentRoom && (
        <RecentRoomDialog
          room={recentRoom}
          onClose={() => {
            setDismissedRoom(recentRoom.code);
            setRecentRoom(null);
          }}
        />
      )}

      <div
        className={`flex min-h-0 flex-1 flex-col gap-3 ${
          identityReady ? "" : "justify-center pb-16"
        }`}
      >
        <m.section
          aria-label="Your player"
          className="shrink-0 rounded-3xl border border-white/10 bg-panel px-4 pt-2 pb-4"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          <ProfileFields
            profile={profile}
            compact={identityReady}
            avatarConfirmed={avatarConfirmed}
            onAvatarConfirmed={() => {
              confirmAvatar();
              setAvatarConfirmed(true);
              setError(null);
            }}
            onChange={(next) => {
              setProfile(next);
              setError(null);
            }}
          />
        </m.section>

        {identityReady && (
          <m.div
            className="grid min-h-0 flex-1 content-start gap-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.04 }}
          >
            <form
              className="grid shrink-0 gap-2 rounded-2xl border border-white/10 bg-panel p-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (code.length !== 4 || !ready()) return;
                navigate(`/r/${code}`, { autoJoin: true });
              }}
            >
              <label htmlFor="room-code" className="text-sm font-semibold text-muted">
                Got a room code?
              </label>
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <input
                    id="room-code"
                    className="peer absolute inset-0 z-10 w-full cursor-text opacity-0"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    maxLength={4}
                    value={code}
                    onChange={(event) => {
                      setCode(cleanCode(event.currentTarget.value));
                    }}
                  />
                  <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((index) => (
                      <span
                        key={index}
                        className={`grid h-12 place-items-center rounded-lg border-2 bg-felt font-mono text-xl font-bold ${
                          code[index]
                            ? "border-wool-gold/70 text-text"
                            : index === code.length
                              ? "border-muted text-muted/40 peer-focus:border-wool-gold"
                              : "border-white/10 text-muted/40"
                        }`}
                      >
                        {code[index] ?? "ABCD"[index]}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  className="min-h-touch shrink-0 rounded-xl border-2 border-ivory px-4 font-bold disabled:border-muted disabled:text-muted"
                  disabled={code.length !== 4}
                >
                  Join
                </button>
              </div>
            </form>

            <GameLineup />
          </m.div>
        )}
      </div>

      <div className="shrink-0">
        <p role="alert" className="min-h-5 text-center text-sm text-alert-coral">
          {error}
        </p>
        {identityReady && (
          <button type="button" className={primary} disabled={busy} onClick={() => void create()}>
            <PlusCircleIcon size={22} weight="bold" aria-hidden="true" />
            {busy ? "Creating…" : "Create a room"}
          </button>
        )}
      </div>
    </main>
  );
}
