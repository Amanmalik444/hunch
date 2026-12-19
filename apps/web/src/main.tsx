import { Opening, SoundEngine } from "@mwp/ui";
import { SpeakerHighIcon, SpeakerSlashIcon } from "@phosphor-icons/react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { SoundContext } from "./lib/sound.tsx";
import { pruneSeats } from "./lib/storage.ts";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const muteKey = "mwp:muted";
const openedKey = "mwp:opened";

// A same-tab reload (e.g. iOS restoring a discarded tab mid-game) skips the opening.
function openedThisTab(): boolean {
  try {
    return sessionStorage.getItem(openedKey) === "1";
  } catch {
    return false;
  }
}

function Shell() {
  const [opening, setOpening] = useState(() => !openedThisTab());
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(muteKey) === "true";
    } catch (error) {
      console.warn("Could not read sound preference", error);
      return false;
    }
  });
  const [sound] = useState(() => {
    const engine = new SoundEngine();
    engine.setMuted(muted);
    return engine;
  });
  const muteButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Any tap resumes audio that iOS suspended, e.g. after a call or a reload.
    const unlock = () => {
      sound.unlock();
    };
    window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock, { capture: true });
    };
  }, [sound]);
  function toggleSound() {
    const next = !muted;
    sound.setMuted(next);
    if (!next) sound.unlock();
    setMuted(next);
    try {
      localStorage.setItem(muteKey, String(next));
    } catch (error) {
      console.warn("Could not save sound preference", error);
    }
  }
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <SoundContext value={sound}>
          <div
            inert={opening}
            onClick={(event) => {
              const target = event.target;
              if (!(target instanceof Element)) return;
              const control = target.closest("button, a[href], summary, [role='button']");
              if (
                !control ||
                control.closest("[data-sound-handled], [disabled], [aria-disabled='true']")
              )
                return;
              void sound.play("tap");
            }}
            onChange={(event) => {
              const target = event.target;
              if (
                target instanceof HTMLSelectElement ||
                (target instanceof HTMLInputElement &&
                  (target.type === "checkbox" || target.type === "radio"))
              ) {
                void sound.play("tap");
              }
            }}
            onKeyDown={(event) => {
              const target = event.target;
              if (
                event.key === "Escape" &&
                target instanceof Element &&
                target.closest('dialog[open], [aria-expanded="true"][aria-controls]')
              ) {
                void sound.play("tap");
              }
            }}
          >
            <button
              type="button"
              ref={muteButton}
              aria-label="Sound"
              aria-pressed={!muted}
              onClick={toggleSound}
              className="fixed top-[max(0.5rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 grid size-touch place-items-center rounded-full border border-muted bg-panel"
            >
              {muted ? (
                <SpeakerSlashIcon size={22} aria-hidden="true" />
              ) : (
                <SpeakerHighIcon size={22} aria-hidden="true" />
              )}
            </button>
            <App
              replayOpening={() => {
                setOpening(true);
              }}
            />
          </div>
          {opening && (
            <Opening
              sound={sound}
              muted={muted}
              onDone={() => {
                setOpening(false);
                try {
                  sessionStorage.setItem(openedKey, "1");
                } catch {
                  // Private mode without storage just replays the opening.
                }
                requestAnimationFrame(() => muteButton.current?.focus());
              }}
            />
          )}
        </SoundContext>
      </LazyMotion>
    </MotionConfig>
  );
}

pruneSeats();

createRoot(root).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
);
