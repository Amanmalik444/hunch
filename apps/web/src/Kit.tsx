import {
  AvatarPicker,
  AvatarRing,
  BottomActionBar,
  HostDrawer,
  MascotFrame,
  PhaseBanner,
  PressToRevealCard,
  SyncedCountdownBar,
  ToastBanner,
  mascotMoods,
  tabletopCues,
} from "@mwp/ui";
import type { SoundEngine, TablePlayer } from "@mwp/ui";
import { useState } from "react";

const pages = ["Avatars", "Cards", "Table", "Effects"] as const;
type Page = (typeof pages)[number];
const control = "min-h-touch rounded-lg border border-muted bg-panel px-3";
const players: TablePlayer[] = [
  { id: "1", name: "Asha", avatarSeed: "Asha", connected: true, active: true },
  { id: "2", name: "Devi", avatarSeed: "Devi", connected: true, submitted: true },
  { id: "3", name: "Jo", avatarSeed: "Jo", connected: false },
];

export function Kit({ sound, replayOpening }: { sound: SoundEngine; replayOpening: () => void }) {
  const [page, setPage] = useState<Page>("Avatars");
  const [seed, setSeed] = useState("Pocket Tabletop");
  const [deadline, setDeadline] = useState(() => Date.now() + 30_000);
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState(false);
  const [mood, setMood] = useState<(typeof mascotMoods)[number]>("idle");
  const [cue, setCue] = useState<(typeof tabletopCues)[number]>("tap");
  const [played, setPlayed] = useState("");
  return (
    <main className="mx-auto flex min-w-0 max-w-[430px] flex-col gap-3 p-4 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <h1 className="text-xl font-bold">Pocket Tabletop kit</h1>
      <nav aria-label="Kit sections" className="grid grid-cols-4 gap-1">
        {pages.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setPage(item);
            }}
            aria-pressed={item === page}
            className="min-h-touch rounded-lg border border-muted bg-panel text-sm aria-pressed:bg-ivory aria-pressed:text-ink"
          >
            {item}
          </button>
        ))}
      </nav>
      {page === "Avatars" && (
        <>
          <AvatarPicker seed={seed} onChange={setSeed} />
          <AvatarRing players={players} />
        </>
      )}
      {page === "Cards" && (
        <>
          <PressToRevealCard>Sample secret: moonstone</PressToRevealCard>
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="flex rounded-lg bg-ivory">
              <img src="/kenney-board-game-icons/dice.png" width={48} height={48} alt="Dice" />
              <img src="/kenney-board-game-icons/pawn.png" width={48} height={48} alt="Pawn" />
            </span>
            <a
              className="inline-flex min-h-touch items-center underline"
              href="https://kenney.nl/assets/board-game-icons"
            >
              Kenney tabletop sprites (CC0)
            </a>
          </div>
        </>
      )}
      {page === "Table" && (
        <>
          <PhaseBanner title="Discussion">
            <SyncedCountdownBar phaseEndsAt={deadline} clockOffsetMs={0} durationMs={30_000} />
          </PhaseBanner>
          {toast && <ToastBanner>Vote locked</ToastBanner>}
          <BottomActionBar>
            <button
              type="button"
              data-sound-handled
              className={control}
              onClick={() => {
                setDeadline(Date.now() + 30_000);
              }}
            >
              Reset
            </button>
            <button
              type="button"
              className={control}
              onClick={() => {
                setToast(!toast);
              }}
            >
              Vote
            </button>
            <button
              type="button"
              className={control}
              onClick={() => {
                setDrawer(true);
              }}
            >
              Host controls
            </button>
          </BottomActionBar>
          <HostDrawer
            open={drawer}
            onClose={() => {
              setDrawer(false);
            }}
          >
            <p className="mt-2 text-muted">Example host drawer</p>
          </HostDrawer>
        </>
      )}
      {page === "Effects" && (
        <>
          <MascotFrame mood={mood} />
          <label className="grid gap-1">
            Mascot mood
            <select
              className={control}
              value={mood}
              onChange={(event) => {
                const selected = mascotMoods.find((item) => item === event.currentTarget.value);
                if (selected) setMood(selected);
              }}
            >
              {mascotMoods.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            Sound cue
            <select
              className={control}
              value={cue}
              onChange={(event) => {
                const selected = tabletopCues.find((item) => item === event.currentTarget.value);
                if (selected) setCue(selected);
              }}
            >
              {tabletopCues.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <BottomActionBar>
            <button
              type="button"
              className={control}
              onClick={() => {
                void sound.play(cue);
                setPlayed(cue);
              }}
            >
              Preview cue
            </button>
            <button type="button" className={control} onClick={replayOpening}>
              Replay opening
            </button>
          </BottomActionBar>
          <div role="status">{played && `Cue: ${played}`}</div>
        </>
      )}
    </main>
  );
}
