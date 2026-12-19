import { PlayerProfile, roomAlphabet } from "@mwp/core";
import { meta as oddWoolMeta } from "@mwp/odd-wool/meta";
import { PlusCircleIcon } from "@phosphor-icons/react";
import { m } from "motion/react";
import { useState } from "react";
import { ProfileFields } from "../components/ProfileFields.tsx";
import { createRoom, CreateRoomError } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { useSound } from "../lib/sound.tsx";
import { loadProfile, saveProfile } from "../lib/storage.ts";

const primary =
  "flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-wool-gold px-4 text-lg font-black text-ink shadow-[0_6px_0_rgb(0_0_0/0.35)] transition-transform active:translate-y-1 active:shadow-none disabled:opacity-50";

const spring = { type: "spring", stiffness: 340, damping: 24 } as const;
const game = oddWoolMeta;

const notCodeLetter = new RegExp(`[^${roomAlphabet}]`, "g");

function cleanCode(value: string): string {
  return value.toUpperCase().replace(notCodeLetter, "").slice(0, 4);
}

export function Landing() {
  const sound = useSound();
  const [profile, setProfile] = useState<PlayerProfile>(
    () => loadProfile() ?? { nickname: "", avatarSeed: crypto.randomUUID() },
  );
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = PlayerProfile.safeParse(profile);
  const named = parsed.success;

  function ready(): PlayerProfile | null {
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
      <header className="flex min-h-touch items-center pr-14">
        <h1 className="text-2xl leading-none font-black tracking-tight">
          <span className="text-wool-gold">Islamic</span> Dessert <span aria-hidden="true">🥧</span>
          <span className="mt-1 block text-sm font-medium tracking-normal text-muted">
            Party games for the call
          </span>
        </h1>
      </header>

      <div className="flex flex-1 flex-col justify-center gap-3">
        <m.section
          aria-label="Your player"
          className="rounded-3xl border border-white/10 bg-panel px-4 pt-2 pb-4"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          <ProfileFields
            profile={profile}
            onChange={(next) => {
              setProfile(next);
              setError(null);
            }}
          />
        </m.section>

        <m.section
          aria-label="Tonight's game"
          className="flex items-center gap-3 rounded-2xl border border-wool-gold/40 bg-panel p-3"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.06 }}
        >
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-felt">
            <SheepIcon />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold tracking-widest text-wool-gold uppercase">
              Tonight’s game
            </p>
            <p className="truncate font-bold">{game.name}</p>
            <p className="truncate text-xs text-muted">{game.tagline}</p>
          </div>
          <p className="shrink-0 text-right text-xs text-muted">
            <span className="block font-semibold text-text">
              {game.minPlayers}–{game.maxPlayers}
            </span>
            players
          </p>
        </m.section>

        <m.form
          className="grid gap-2 rounded-2xl border border-white/10 bg-panel p-3"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.12 }}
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
              disabled={code.length !== 4 || !named}
            >
              Join
            </button>
          </div>
        </m.form>
      </div>

      <div className="grid gap-2">
        <p role="alert" className="min-h-5 text-center text-sm text-alert-coral">
          {error}
        </p>
        <button
          type="button"
          className={primary}
          disabled={busy || !named}
          onClick={() => void create()}
        >
          <PlusCircleIcon size={22} weight="bold" aria-hidden="true" />
          {busy ? "Creating…" : "Create a room"}
        </button>
      </div>
    </main>
  );
}

function SheepIcon() {
  return (
    <svg viewBox="0 0 120 90" className="w-10" aria-hidden="true">
      <path
        d="M25 67c-13 0-19-9-16-19-7-10 0-22 11-22 2-13 17-18 27-9 10-10 26-7 31 5 15-5 27 5 25 17 12 7 11 25-2 29-8 12-24 13-34 5-11 9-27 8-35-1-3 3-8 5-13 5Z"
        fill="var(--color-ink)"
        stroke="var(--color-wool-gold)"
        strokeWidth="5"
      />
      <path
        d="M39 54q8-11 16 0M68 54q8-11 16 0M48 69h24"
        fill="none"
        stroke="var(--color-ivory)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
