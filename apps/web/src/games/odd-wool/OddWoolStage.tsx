import { HostCommand } from "@mwp/core";
import type { GameStageProps } from "../catalog.ts";
import { viewSchema } from "@mwp/odd-wool/protocol";
import type { OddWoolView, Outcome, Phase } from "@mwp/odd-wool/protocol";
import {
  BottomActionBar,
  PhaseBanner,
  PressToRevealCard,
  SyncedCountdownBar,
  AvatarImage,
  haptic,
} from "@mwp/ui";
import type { SoundCue } from "@mwp/ui";
import { m, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { button } from "../../components/RoomFrame.tsx";
import { useSound } from "../../lib/sound.tsx";

const phaseNames: Record<Phase, string> = {
  peek: "Secret peek",
  clues: "Clue round",
  vote: "Make your case",
  tiebreak: "One last vote",
  steal: "Final word",
  result: "Round reveal",
};

const outcomes: Record<Outcome, string> = {
  wrong_pick: "The Flock picked the wrong player.",
  tie: "The vote ended in a tie. The Black Sheep escapes.",
  no_votes: "No votes were cast. The Black Sheep escapes.",
  stolen: "The Black Sheep stole the word!",
  caught: "The Flock caught the Black Sheep.",
  void: "The round is void because a Black Sheep left.",
};

const outcomeSounds: Record<Outcome, SoundCue> = {
  wrong_pick: "victory",
  tie: "thud",
  no_votes: "thud",
  stolen: "victory",
  caught: "revealCaught",
  void: "buzzer",
};

type MascotMood = "idle" | "peeking" | "sweating" | "caught" | "victory";

function RoleEmblem({ role }: { role: OddWoolView["me"]["role"] }) {
  return (
    <svg viewBox="0 0 48 48" className="size-12" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="var(--color-panel)" stroke="var(--color-wool-gold)" />
      {role === "unknown" ? (
        <text
          x="24"
          y="32"
          fill="var(--color-ivory)"
          fontSize="25"
          fontWeight="700"
          textAnchor="middle"
        >
          ?
        </text>
      ) : (
        <>
          <path
            d="M13 29c-4-2-3-8 1-9 0-5 6-7 9-3 4-4 10-1 10 3 5 0 7 6 3 9-1 5-7 6-11 3-4 3-10 2-12-3Z"
            fill={role === "sheep" ? "var(--color-ink)" : "var(--color-ivory)"}
            stroke="var(--color-wool-gold)"
            strokeWidth="2"
          />
          <path
            d="M20 24h.1M28 24h.1M22 29q2 2 4 0"
            fill="none"
            stroke={role === "sheep" ? "var(--color-ivory)" : "var(--color-ink)"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

function PrivateCard({ view }: { view: OddWoolView }) {
  const { role, word, secretIndex } = view.me;
  return (
    <div className="grid min-w-0 justify-items-center gap-1 text-center wrap-anywhere">
      <RoleEmblem role={role} />
      <p className="text-xs font-bold tracking-widest uppercase">{view.topic}</p>
      {role === "sheep" ? (
        <>
          <p className="text-xl font-black">Black Sheep</p>
          <p className="text-sm">Blank card. Listen closely to the clues.</p>
        </>
      ) : (
        <>
          <p className="text-xs">{role === "unknown" ? "Your word" : "Flock word"}</p>
          <p className="text-xl font-black">{word}</p>
          {secretIndex !== null && (
            <p className="text-sm">
              Grid spot {Math.floor(secretIndex / 4) + 1}, {(secretIndex % 4) + 1}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function BlackSheepMascot({ mood }: { mood: MascotMood }) {
  return (
    <m.svg
      viewBox="0 0 120 90"
      className="mx-auto h-16 w-24"
      aria-hidden="true"
      animate={
        mood === "caught"
          ? { y: [0, 3, 0], rotate: [0, -12, -8], scale: [1, 0.89, 0.94] }
          : {
              y: mood === "peeking" ? -3 : 0,
              rotate: mood === "sweating" ? 4 : 0,
              scale: mood === "victory" ? 1.08 : 1,
            }
      }
      transition={
        mood === "caught"
          ? { duration: 0.78, times: [0, 0.18, 1], ease: "easeOut" }
          : { type: "spring", stiffness: 340, damping: 24 }
      }
    >
      <path
        d="M25 67c-13 0-19-9-16-19-7-10 0-22 11-22 2-13 17-18 27-9 10-10 26-7 31 5 15-5 27 5 25 17 12 7 11 25-2 29-8 12-24 13-34 5-11 9-27 8-35-1-3 3-8 5-13 5Z"
        fill="var(--color-panel)"
        stroke="var(--color-wool-gold)"
        strokeWidth="4"
      />
      {mood === "caught" ? (
        <g fill="none" stroke="var(--color-ivory)" strokeWidth="4" strokeLinecap="round">
          <path d="m41 48 12 12m0-12L41 60m27-12 12 12m0-12L68 60" />
          <path d="M47 72q13-12 26 0" />
        </g>
      ) : (
        <>
          <path
            d="M39 54q8-11 16 0M68 54q8-11 16 0"
            fill="none"
            stroke="var(--color-ivory)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {mood === "victory" ? (
            <path
              d="M45 67q15 17 30 0"
              fill="none"
              stroke="var(--color-wool-gold)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M48 69h24"
              fill="none"
              stroke="var(--color-ivory)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}
        </>
      )}
      {mood === "sweating" && <path d="M99 24q10 14 0 16t0-16Z" fill="var(--color-order-cyan)" />}
    </m.svg>
  );
}

const caughtSparks = [
  { kind: "rect", x: 35.8, y: 48, size: 8.4, rotate: -113, fill: "var(--color-wool-gold)" },
  { kind: "dot", x: 60.7, y: 28.2, size: 3.6, rotate: 0, fill: "var(--color-ok)" },
  { kind: "rect", x: 110, y: 18, size: 6.8, rotate: -45, fill: "var(--color-ivory)" },
  { kind: "dot", x: 159.3, y: 28.2, size: 3.6, rotate: 0, fill: "var(--color-ok)" },
  { kind: "rect", x: 184.2, y: 48, size: 8.4, rotate: 23, fill: "var(--color-wool-gold)" },
  { kind: "dot", x: 186.1, y: 80.8, size: 3.2, rotate: 0, fill: "var(--color-wool-gold)" },
  { kind: "dot", x: 33.9, y: 80.8, size: 3.2, rotate: 0, fill: "var(--color-wool-gold)" },
] as const;

// Layers from docs/asset-handoff/motion/layers, centred on the 220x132 sheep slot.
function CaughtReveal({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const layer = "pointer-events-none absolute top-1/2 left-1/2 h-[132px] w-[220px] -translate-1/2";
  return (
    <div className="relative mx-auto grid h-24 w-24 place-items-center" data-testid="caught-reveal">
      <m.svg
        viewBox="0 0 220 132"
        className={layer}
        aria-hidden="true"
        initial={{ opacity: reduceMotion ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.14, duration: 0.64 }}
      >
        <ellipse
          cx="110"
          cy="66"
          rx="60"
          ry="39"
          fill="none"
          stroke="var(--color-wool-gold)"
          strokeWidth="2"
          strokeOpacity="0.4"
          strokeDasharray="6 6"
        />
        <ellipse
          cx="110"
          cy="66"
          rx="52"
          ry="33"
          fill="none"
          stroke="var(--color-ok)"
          strokeWidth="1.5"
          strokeOpacity="0.28"
        />
      </m.svg>
      {!reduceMotion && (
        <>
          <svg viewBox="0 0 220 132" className={layer} aria-hidden="true">
            <m.ellipse
              cx="110"
              cy="66"
              rx="64"
              ry="42"
              fill="none"
              stroke="var(--color-wool-gold)"
              strokeWidth="3.5"
              strokeOpacity="0.9"
              style={{ transformOrigin: "110px 66px", transformBox: "view-box" }}
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1.28, opacity: [0, 0.88, 0] }}
              transition={{ delay: 0.1, duration: 0.4, ease: "easeOut" }}
            />
            <m.ellipse
              cx="110"
              cy="66"
              rx="54"
              ry="34"
              fill="none"
              stroke="var(--color-ok)"
              strokeWidth="2.5"
              strokeOpacity="0.75"
              style={{ transformOrigin: "110px 66px", transformBox: "view-box" }}
              initial={{ scale: 0.81, opacity: 0 }}
              animate={{ scale: 1.29, opacity: [0, 0.68, 0] }}
              transition={{ delay: 0.14, duration: 0.4, ease: "easeOut" }}
            />
          </svg>
          <m.svg
            viewBox="0 0 220 132"
            className={layer}
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.6, rotate: 0, y: 0 }}
            animate={{ opacity: [0, 1, 0], scale: 1, rotate: 70, y: 6 }}
            transition={{ delay: 0.14, duration: 0.5, ease: "easeOut" }}
          >
            {caughtSparks.map((spark) =>
              spark.kind === "dot" ? (
                <circle
                  key={`${spark.x}:${spark.y}`}
                  cx={spark.x}
                  cy={spark.y}
                  r={spark.size}
                  fill={spark.fill}
                />
              ) : (
                <rect
                  key={`${spark.x}:${spark.y}`}
                  x={spark.x - spark.size / 2}
                  y={spark.y - spark.size / 2}
                  width={spark.size}
                  height={spark.size}
                  rx="1.2"
                  fill={spark.fill}
                  transform={`rotate(${spark.rotate} ${spark.x} ${spark.y})`}
                />
              ),
            )}
          </m.svg>
        </>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}

function RoundTimer({
  endsAt,
  durationMs,
  clockOffsetMs,
}: {
  endsAt: number | null;
  durationMs: number;
  clockOffsetMs: number;
}) {
  if (endsAt === null || durationMs === 0) return null;
  return (
    <SyncedCountdownBar
      phaseEndsAt={endsAt}
      durationMs={durationMs}
      clockOffsetMs={clockOffsetMs}
      label="seconds remaining"
    />
  );
}

export function OddWoolStage(props: GameStageProps) {
  const parsed = viewSchema.safeParse(props.game.view);
  if (!parsed.success) {
    return (
      <section className="grid flex-1 content-center justify-items-center gap-3 text-center">
        <h1 className="text-xl font-bold">Update needed</h1>
        <p className="text-muted">This Odd Wool round needs a newer app version.</p>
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
  return <OddWoolRound {...props} view={parsed.data} />;
}

function OddWoolRound({
  snapshot,
  game,
  isHost,
  clockOffsetMs,
  act,
  command,
  view,
}: GameStageProps & { view: OddWoolView }) {
  const sound = useSound();
  const [selectedGridWord, setSelectedGridWord] = useState<number | null>(null);
  const activePlayers = snapshot.players.filter((player) =>
    view.players.some((gamePlayer) => gamePlayer.id === player.playerId),
  );
  const self = snapshot.selfId;
  const currentSpeaker = view.order[view.turn];
  const nextSpeaker = view.order[view.turn + 1];
  const speaker = activePlayers.find((player) => player.playerId === currentSpeaker);
  const speaking = currentSpeaker === self;
  const reduceMotion = useReducedMotion();
  const playerName = (id: string) =>
    snapshot.players.find((player) => player.playerId === id)?.nickname ?? "Player";
  const cueKey =
    view.phase === "clues"
      ? `${view.round}:clues:${view.turn}:${currentSpeaker ?? ""}`
      : `${view.round}:${view.phase}`;
  const previousCue = useRef(cueKey);
  const reveal = view.reveal;
  const outcome = reveal?.outcome;

  useEffect(() => {
    if (previousCue.current === cueKey) return;
    previousCue.current = cueKey;
    if (view.phase === "clues") {
      void sound.play("turn");
      if (speaking) haptic("turn");
    } else if (view.phase === "peek" || view.phase === "steal") {
      void sound.play("screen");
    } else if (view.phase === "vote" || view.phase === "tiebreak") {
      void sound.play("voteLock");
      haptic("turn");
    } else {
      void sound.play(outcome ? outcomeSounds[outcome] : "thud");
      haptic("peek");
    }
  }, [cueKey, outcome, sound, speaking, view.phase]);

  const mood: MascotMood =
    view.phase === "result" && reveal?.outcome === "stolen"
      ? "victory"
      : view.phase === "result" && reveal?.outcome === "caught"
        ? "caught"
        : view.phase === "peek"
          ? "peeking"
          : view.phase === "vote" || view.phase === "tiebreak" || view.phase === "steal"
            ? "sweating"
            : "idle";

  function voteFor(target: string) {
    act({
      type: "vote",
      round: view.round,
      stage: view.phase === "tiebreak" ? "tiebreak" : "vote",
      target,
    });
    void sound.play("voteLock");
    haptic("turn");
  }

  function nextCommand(action: "PLAY_AGAIN" | "RESET_TO_LOBBY") {
    const hostCommand = HostCommand.safeParse({ command: action, seq: game.seq });
    if (hostCommand.success) command(hostCommand.data);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <PhaseBanner title={phaseNames[view.phase]}>
        <div className="grid gap-2">
          <p className="text-sm text-muted">
            Round {view.round} of {view.rounds} · {activePlayers.length} players
          </p>
          <RoundTimer
            endsAt={view.endsAt}
            durationMs={view.durationMs}
            clockOffsetMs={clockOffsetMs}
          />
        </div>
      </PhaseBanner>

      {view.phase === "clues" && (
        <section
          className={view.grid ? "shrink-0" : "grid min-h-0 flex-1 content-center"}
          aria-label="Clue handoff"
        >
          <div
            role="status"
            aria-atomic="true"
            className="grid gap-2 rounded-2xl border border-wool-gold/50 bg-panel p-3"
          >
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">
              Clue {view.turn + 1} of {view.order.length} · On your call
            </p>
            <div className="flex items-center gap-3">
              {speaker && (
                <AvatarImage
                  avatarSeed={speaker.avatarSeed}
                  size={48}
                  className="size-12 shrink-0 rounded-full"
                />
              )}
              <div className="min-w-0">
                <p
                  data-testid="speaker-name"
                  className={`relative isolate text-xl leading-tight font-bold wrap-anywhere ${reduceMotion ? "text-wool-gold" : ""}`}
                >
                  {!reduceMotion && (
                    <m.span
                      key={cueKey}
                      aria-hidden="true"
                      data-testid="speaker-shine"
                      className="pointer-events-none absolute -inset-x-2 -inset-y-1 -z-10 rounded-lg bg-wool-gold/40"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 1, 0] }}
                      transition={{ duration: 1.1, times: [0, 0.35, 1], ease: "easeOut" }}
                    />
                  )}
                  {speaking ? "You’re up" : `${playerName(currentSpeaker ?? "")} is up`}
                </p>
                <p className="text-sm text-muted">
                  {speaking
                    ? "Say one short clue. Don’t say your word."
                    : "Listen for a clue that doesn’t fit."}
                </p>
              </div>
            </div>
            <p className="flex items-center gap-2 border-t border-white/10 pt-2 text-sm font-semibold">
              <ArrowRightIcon size={16} className="shrink-0 text-wool-gold" aria-hidden="true" />
              <span className="min-w-0 wrap-anywhere">
                {nextSpeaker === self
                  ? "You’re next"
                  : nextSpeaker
                    ? `Up next: ${playerName(nextSpeaker)}`
                    : "Last clue. Then make your case."}
              </span>
            </p>
          </div>
          {!view.grid && (
            <p className="pt-3 text-center text-sm text-muted wrap-anywhere">Topic: {view.topic}</p>
          )}
        </section>
      )}

      <section
        key={`${view.round}:${view.phase}`}
        hidden={view.phase === "clues" && !view.grid}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <m.div
          className="grid min-h-full content-start gap-3 pb-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 24 }}
        >
          {view.phase !== "clues" && view.phase !== "result" && <BlackSheepMascot mood={mood} />}

          {view.phase === "peek" && (
            <div className="grid gap-2">
              <p className="text-center text-sm text-muted">
                Hold your card to peek. Release to hide it.
              </p>
              <PressToRevealCard
                label="Hold to peek"
                revealedLabel="Release to hide"
                soundHandled
                onReveal={() => {
                  void sound.play("peekHold");
                  haptic("peek");
                }}
                onRelease={() => {
                  void sound.play("tap");
                  if (!view.peeked.includes(self)) act({ type: "peeked", round: view.round });
                }}
              >
                <PrivateCard view={view} />
              </PressToRevealCard>
              {view.order[0] && (
                <p className="text-center text-sm font-semibold">
                  {view.order[0] === self
                    ? "You give the first clue"
                    : `First clue: ${playerName(view.order[0])}`}
                </p>
              )}
              <p className="text-center text-sm text-muted" aria-live="polite">
                {view.peeked.length}/{activePlayers.length} cards checked
              </p>
            </div>
          )}

          {(view.phase === "vote" || view.phase === "tiebreak") && (
            <section className="grid gap-3">
              <div className="text-center">
                <h3 className="text-lg font-bold">
                  {view.phase === "tiebreak"
                    ? "Vote between the tied players"
                    : "Which clue didn’t fit?"}
                </h3>
                {view.phase === "vote" && (
                  <p className="text-sm text-muted">
                    Talk it out on the call, then vote when you’re ready.
                  </p>
                )}
                <p className="text-sm text-muted" aria-live="polite">
                  {view.voted.length}/{activePlayers.length} votes in
                  {view.myVote ? ` · Your pick: ${playerName(view.myVote)}` : ""}
                </p>
              </div>
              {view.votes && <VoteReveal votes={view.votes} playerName={playerName} />}
              <div className="grid grid-cols-2 gap-2">
                {activePlayers
                  .filter((player) => player.playerId !== self)
                  .filter(
                    (player) =>
                      view.phase !== "tiebreak" ||
                      (view.candidates ?? []).includes(player.playerId),
                  )
                  .map((player) => (
                    <button
                      key={player.playerId}
                      type="button"
                      data-sound-handled
                      className={`flex min-h-touch items-center gap-2 rounded-xl border p-2 text-left ${
                        view.myVote === player.playerId
                          ? "border-wool-gold bg-panel"
                          : "border-muted bg-felt"
                      }`}
                      aria-label={`Vote for ${player.nickname}`}
                      aria-pressed={view.myVote === player.playerId}
                      onClick={() => {
                        voteFor(player.playerId);
                      }}
                    >
                      <AvatarImage
                        avatarSeed={player.avatarSeed}
                        size={40}
                        className="size-10 shrink-0 rounded-full"
                      />
                      <span className="truncate font-semibold">{player.nickname}</span>
                    </button>
                  ))}
              </div>
            </section>
          )}

          {view.phase === "steal" && (
            <section className="grid justify-items-center gap-3 rounded-2xl border border-alert-coral/40 bg-panel p-4 text-center">
              <p className="text-sm font-semibold text-alert-coral">
                {view.accused?.id === self
                  ? "You were caught. Steal the word to turn it around."
                  : `${playerName(view.accused?.id ?? "")} gets one final guess.`}
              </p>
              {view.accused?.id === self ? (
                <div className="grid w-full grid-cols-2 gap-2">
                  {(view.options ?? []).map((word) => (
                    <button
                      key={word}
                      type="button"
                      data-sound-handled
                      aria-label={`Guess ${word}`}
                      className="min-h-touch rounded-xl border border-muted bg-felt px-2 font-semibold"
                      onClick={() => {
                        act({ type: "guess", round: view.round, word });
                        void sound.play("cardFlip");
                      }}
                    >
                      {word}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">Watch the countdown and let them guess.</p>
              )}
            </section>
          )}

          {view.mode === "grid" && view.grid && view.phase !== "result" && (
            <section className="grid gap-2" aria-label="Word grid">
              <h3 className="text-sm font-semibold">The 16-word grid</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {view.grid.map((word, index) => (
                  <button
                    key={`${index}:${word}`}
                    type="button"
                    className={`min-h-touch min-w-0 rounded-lg border px-1 text-xs font-semibold wrap-anywhere ${
                      selectedGridWord === index
                        ? "border-wool-gold bg-panel"
                        : "border-muted bg-felt"
                    }`}
                    aria-pressed={selectedGridWord === index}
                    onClick={() => {
                      setSelectedGridWord(selectedGridWord === index ? null : index);
                    }}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </section>
          )}

          {view.phase === "result" && reveal && (
            <section className="grid gap-3">
              <div className="grid gap-2 rounded-2xl border border-wool-gold/50 bg-panel p-4 text-center">
                {reveal.outcome === "caught" ? (
                  <CaughtReveal>
                    <BlackSheepMascot mood={mood} />
                  </CaughtReveal>
                ) : (
                  <BlackSheepMascot mood={mood} />
                )}
                <h3 className="text-xl font-bold">{outcomes[reveal.outcome]}</h3>
                {Object.keys(reveal.imposters).length > 0 && (
                  <p className="text-sm text-wool-gold wrap-anywhere">
                    Black Sheep: {Object.keys(reveal.imposters).map(playerName).join(", ")}
                  </p>
                )}
                <p className="text-sm text-muted wrap-anywhere">
                  Secret: <strong className="text-text">{reveal.secret}</strong>
                  {reveal.spyWord && ` · Spy word: ${reveal.spyWord}`}
                </p>
              </div>
              <details className="rounded-xl border border-muted bg-felt px-3">
                <summary className="min-h-touch cursor-pointer content-center font-semibold">
                  Votes & scores
                </summary>
                <div className="grid gap-2 pb-2">
                  {view.votes && <VoteReveal votes={view.votes} playerName={playerName} />}
                  <ol className="grid gap-2" aria-label="Final scores">
                    {[...view.players]
                      .sort((a, b) => b.score - a.score)
                      .map((player) => (
                        <li
                          key={player.id}
                          className="flex min-h-touch items-center justify-between gap-2 rounded-xl bg-panel px-3"
                        >
                          <span className="min-w-0 font-semibold wrap-anywhere">
                            {playerName(player.id)}
                          </span>
                          <span className="shrink-0 font-mono font-bold">
                            {player.score} pts
                            {reveal.gains[player.id] ? ` (+${reveal.gains[player.id]})` : ""}
                          </span>
                        </li>
                      ))}
                  </ol>
                </div>
              </details>
              {!view.final && (
                <p className="text-center text-sm text-muted">
                  {view.ready.includes(self) ? "Waiting for everyone…" : "Ready for another round?"}
                </p>
              )}
            </section>
          )}
        </m.div>
      </section>

      <BottomActionBar>
        {view.phase === "result" && view.final ? (
          isHost ? (
            <>
              <button
                type="button"
                className={button.secondary}
                onClick={() => {
                  nextCommand("RESET_TO_LOBBY");
                }}
              >
                Change mode
              </button>
              <button
                type="button"
                className={button.primary}
                onClick={() => {
                  nextCommand("PLAY_AGAIN");
                }}
              >
                Play again
              </button>
            </>
          ) : (
            <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
              The host can start another game or change the mode.
            </p>
          )
        ) : view.phase === "result" ? (
          <button
            type="button"
            data-sound-handled
            className={button.primary}
            disabled={view.ready.includes(self)}
            onClick={() => {
              act({ type: "next", round: view.round });
              void sound.play("tap");
            }}
          >
            {view.ready.includes(self) ? "Ready ✓" : "Ready for next round"}
          </button>
        ) : view.phase === "peek" ? (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            {view.peeked.includes(self)
              ? "Card checked. Waiting for the flock…"
              : "Hold your card to peek"}
          </p>
        ) : view.phase === "clues" ? (
          <>
            <PressToRevealCard
              key={`${view.round}:${view.turn}:${currentSpeaker ?? ""}`}
              label="Hold to re-peek"
              revealedLabel="Release to hide"
              placement="above"
              soundHandled
              onReveal={() => {
                void sound.play("peekHold");
                haptic("peek");
              }}
              onRelease={() => {
                void sound.play("tap");
              }}
            >
              <PrivateCard view={view} />
            </PressToRevealCard>
            {speaking && (
              <button
                type="button"
                data-sound-handled
                className={button.primary}
                onClick={() => {
                  act({ type: "clue_done", round: view.round, turn: view.turn });
                  void sound.play("tap");
                }}
              >
                {nextSpeaker ? "Pass the clue" : "Finish clues"}
              </button>
            )}
          </>
        ) : view.phase === "vote" || view.phase === "tiebreak" ? (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            Votes stay secret until the vote closes.
          </p>
        ) : (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            {view.accused?.id === self
              ? "Choose one word before time runs out."
              : "One last guess…"}
          </p>
        )}
      </BottomActionBar>
    </div>
  );
}

function VoteReveal({
  votes,
  playerName,
}: {
  votes: Record<string, string>;
  playerName: (id: string) => string;
}) {
  return (
    <ol className="grid gap-1" aria-label="Revealed votes">
      {Object.entries(votes).map(([voter, target], index) => (
        <m.li
          key={voter}
          className="grid grid-cols-2 items-center gap-2 rounded-lg bg-panel px-3 py-2 text-sm wrap-anywhere"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(index * 0.12, 0.6) }}
        >
          <span>{playerName(voter)}</span>
          <span className="text-right text-muted">voted for {playerName(target)}</span>
        </m.li>
      ))}
    </ol>
  );
}
