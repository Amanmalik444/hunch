import { PlayerProfile, roomAlphabet } from "@mwp/core";
import { useState } from "react";
import { ProfileFields } from "../components/ProfileFields.tsx";
import { createRoom, CreateRoomError } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { useSound } from "../lib/sound.tsx";
import { loadProfile, saveProfile } from "../lib/storage.ts";

const primary =
  "min-h-touch w-full rounded-xl bg-ivory px-4 text-lg font-bold text-ink disabled:opacity-50";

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
    <main className="mx-auto flex h-dvh max-w-[430px] flex-col gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="pr-14">
        <p className="text-xs tracking-widest text-muted uppercase">Islamic Dessert</p>
        <h1 className="text-table-title leading-tight font-bold">Party games for the call</h1>
      </header>

      <section aria-label="Your player" className="rounded-2xl border border-white/10 bg-panel p-4">
        <ProfileFields
          profile={profile}
          onChange={(next) => {
            setProfile(next);
            setError(null);
          }}
        />
      </section>

      <form
        className="grid gap-2 rounded-2xl border border-white/10 bg-panel p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length !== 4 || !ready()) return;
          navigate(`/r/${code}`, { autoJoin: true });
        }}
      >
        <label htmlFor="room-code" className="text-sm text-muted">
          Got a room code?
        </label>
        <div className="flex gap-2">
          <input
            id="room-code"
            className="min-h-touch w-0 min-w-0 flex-1 rounded-lg border border-muted bg-felt px-3 font-mono text-xl tracking-[0.4em] uppercase"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="ABCD"
            value={code}
            onChange={(event) => {
              setCode(cleanCode(event.currentTarget.value));
            }}
          />
          <button
            type="submit"
            className="min-h-touch rounded-lg border border-ivory px-5 font-semibold disabled:opacity-50"
            disabled={code.length !== 4 || !named}
          >
            Join
          </button>
        </div>
      </form>

      <div className="mt-auto grid gap-2">
        <p role="alert" className="min-h-5 text-center text-sm text-alert-coral">
          {error}
        </p>
        <button
          type="button"
          className={primary}
          disabled={busy || !named}
          onClick={() => void create()}
        >
          {busy ? "Creating…" : "Create a room"}
        </button>
      </div>
    </main>
  );
}
