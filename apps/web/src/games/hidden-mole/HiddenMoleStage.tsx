import { HostCommand } from "@mwp/core";
import type { GameStageProps } from "../catalog.ts";
import {
  AvatarImage,
  BottomActionBar,
  PhaseBanner,
  PressToRevealCard,
  SyncedFlipTimer,
  haptic,
} from "@mwp/ui";
import { viewSchema } from "@mwp/hidden-mole/protocol";
import type { Answer, HiddenMoleView, Phase } from "@mwp/hidden-mole/protocol";
import { m, useReducedMotion } from "motion/react";
import { CheckIcon, LockKeyIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { button } from "../../components/RoomFrame.tsx";
import { useSound } from "../../lib/sound.tsx";
import { visuals } from "./visuals.ts";
import "./hidden-mole.css";

const phaseNames: Record<Phase, string> = {
  role_peek: "Your secret role",
  question_phase: "Ask on the call",
  word_solved_flip: "The clock flips",
  accusation_vote: "Find the Mole",
  result: "The room reveals",
};

const answerLabels: Record<Answer, string> = {
  yes: "Yes",
  no: "No",
  unsure: "Unsure",
};

function roleLabel(role: HiddenMoleView["me"]["role"]) {
  return role === "master"
    ? "Master"
    : role === "mole"
      ? "The Mole"
      : role === "follower"
        ? "Follower"
        : "Citizen";
}

function PrivateRole({
  view,
  playerName,
}: {
  view: HiddenMoleView;
  playerName: (id: string) => string;
}) {
  return (
    <div className="grid justify-items-center gap-2 text-center">
      <img
        src={visuals.roles[view.me.role]}
        alt=""
        aria-hidden="true"
        className="hidden-mole-role-art"
        data-testid="hidden-mole-role-card"
        data-role={view.me.role}
      />
      <p className="text-xl font-black">{roleLabel(view.me.role)}</p>
      {view.me.secret && (
        <>
          <p className="text-xs font-semibold tracking-widest text-muted uppercase">Secret word</p>
          <p className="text-2xl font-black wrap-anywhere">{view.me.secret}</p>
        </>
      )}
      {view.me.role === "follower" && view.me.knownMoleId && (
        <p className="text-sm">
          The Mole is <strong>{playerName(view.me.knownMoleId)}</strong>. Protect them without
          knowing the word.
        </p>
      )}
      {view.me.role === "citizen" && (
        <p className="text-sm text-muted">
          You do not know the word. Ask sharp yes-or-no questions.
        </p>
      )}
    </div>
  );
}

function OutcomeArt({ view }: { view: HiddenMoleView }) {
  const mood =
    view.result?.outcome === "citizens_win"
      ? "caught"
      : view.result?.outcome === "mole_win"
        ? "victory"
        : "idle";
  return (
    <m.img
      src={visuals.mascot[mood]}
      alt=""
      aria-hidden="true"
      className="hidden-mole-mascot mx-auto"
      data-testid="hidden-mole-result-mascot"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 340, damping: 24 }}
    />
  );
}

function Timer({ view, clockOffsetMs }: { view: HiddenMoleView; clockOffsetMs: number }) {
  const sound = useSound();
  const timer = view.timer;
  if (timer.endsAt === null || timer.kind === null) return null;
  return (
    <SyncedFlipTimer
      phaseEndsAt={timer.endsAt}
      clockOffsetMs={clockOffsetMs}
      durationMs={timer.durationMs}
      kind={timer.kind}
      onFinalHeartbeat={() => {
        void sound.play("tickFinal10");
        haptic("turn");
      }}
    />
  );
}

export function HiddenMoleStage(props: GameStageProps) {
  const parsed = viewSchema.safeParse(props.game.view);
  if (!parsed.success) {
    return (
      <section className="grid flex-1 content-center justify-items-center gap-3 text-center">
        <h1 className="text-xl font-bold">Update needed</h1>
        <p className="text-muted">This Hidden Mole round needs a newer app version.</p>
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
  return <HiddenMoleRound {...props} view={parsed.data} />;
}

function HiddenMoleRound({
  snapshot,
  game,
  isHost,
  clockOffsetMs,
  act,
  command,
  view,
}: GameStageProps & { view: HiddenMoleView }) {
  const sound = useSound();
  const reduced = useReducedMotion();
  const [activeAsker, setActiveAsker] = useState<string | null>(null);
  const [choosingGuesser, setChoosingGuesser] = useState(false);
  const previousPhase = useRef(view.phase);
  const self = snapshot.selfId;
  const activePlayers = snapshot.players.filter((player) =>
    view.players.some((active) => active.id === player.playerId),
  );
  const playerName = (id: string) =>
    snapshot.players.find((player) => player.playerId === id)?.nickname ?? "Player";
  const playerStatus = (id: string) => view.players.find((player) => player.id === id);

  useEffect(() => {
    if (previousPhase.current === view.phase) return;
    previousPhase.current = view.phase;
    if (view.phase === "word_solved_flip") {
      void sound.play("screen");
      haptic("turn");
    } else if (view.phase === "accusation_vote") {
      void sound.play("voteLock");
      haptic("turn");
    } else if (view.phase === "result") {
      void sound.play(
        view.result?.outcome === "mole_win"
          ? "victory"
          : view.result?.outcome === "citizens_win"
            ? "revealCaught"
            : "buzzer",
      );
      haptic("peek");
    } else {
      void sound.play("screen");
    }
  }, [sound, view.phase, view.result?.outcome]);

  function answer(answerValue: Answer) {
    if (!activeAsker) return;
    act({
      type: "answer_question",
      round: 1,
      questionSeq: view.questionSeq,
      askerId: activeAsker,
      answer: answerValue,
    });
    setActiveAsker(null);
    void sound.play("tap");
  }

  function playAgain() {
    const action = HostCommand.safeParse({ command: "PLAY_AGAIN", seq: game.seq });
    if (action.success) command(action.data);
  }

  return (
    <div
      className="hidden-mole-stage relative isolate flex min-h-0 flex-1 flex-col gap-3"
      data-testid="hidden-mole-stage"
      data-compact={view.players.length >= 8}
    >
      <PhaseBanner title={phaseNames[view.phase]}>
        <div className="grid grid-cols-[1fr_auto] items-center gap-3">
          <div>
            <p className="text-sm text-muted">Round 1 · {view.players.length} players</p>
            <p className="text-xs text-muted">Talk on the call. Ask on the table.</p>
          </div>
          <Timer view={view} clockOffsetMs={clockOffsetMs} />
        </div>
      </PhaseBanner>

      <section
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        data-testid="hidden-mole-content"
      >
        <m.div
          key={view.phase}
          className="grid min-h-full content-start gap-3 pb-2"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 24 }}
        >
          {view.phase === "role_peek" && (
            <div className="grid gap-3">
              <p className="text-center text-sm text-muted">
                Hold to read your role. Release only when you are ready.
              </p>
              <PressToRevealCard
                label="Hold for your role"
                revealedLabel="Release to hide"
                soundHandled
                onReveal={() => {
                  void sound.play("peekHold");
                  haptic("peek");
                }}
                onRelease={() => {
                  void sound.play("tap");
                  if (!playerStatus(self)?.ready) act({ type: "role_ready", round: 1 });
                }}
              >
                <PrivateRole view={view} playerName={playerName} />
              </PressToRevealCard>
              <p className="text-center text-sm text-muted" aria-live="polite">
                {view.players.filter((player) => player.ready).length}/{view.players.length} ready
              </p>
            </div>
          )}

          {(view.phase === "question_phase" || view.phase === "word_solved_flip") && (
            <section className="grid gap-3">
              <div
                className="rounded-2xl border border-warn/40 bg-panel p-4 text-center"
                data-hidden-mole-question-banner
              >
                <img
                  src={visuals.mascot.idle}
                  alt=""
                  aria-hidden="true"
                  className="hidden-mole-mascot mx-auto"
                />
                <h3 className="text-lg font-bold">
                  {view.phase === "word_solved_flip"
                    ? "Word found. The discussion clock takes over."
                    : view.me.role === "master"
                      ? "Guide the questions. Protect the word."
                      : "Ask one focused question on the call."}
                </h3>
                {view.guesserId && (
                  <p className="text-sm text-warn">{playerName(view.guesserId)} found the word.</p>
                )}
              </div>

              {view.phase === "question_phase" && view.me.role === "master" && (
                <div className="grid gap-2 rounded-2xl border border-muted bg-felt/80 p-3">
                  <p className="text-sm font-semibold">
                    {activeAsker
                      ? `Answer ${playerName(activeAsker)}'s question`
                      : "Who is asking?"}
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {activePlayers
                      .filter((player) => player.playerId !== self)
                      .map((player) => (
                        <button
                          key={player.playerId}
                          type="button"
                          className={`min-h-touch rounded-xl border px-2 font-semibold ${
                            activeAsker === player.playerId
                              ? "border-warn bg-panel"
                              : "border-muted bg-felt"
                          }`}
                          aria-pressed={activeAsker === player.playerId}
                          onClick={() => {
                            setActiveAsker(player.playerId);
                            setChoosingGuesser(false);
                          }}
                        >
                          {player.nickname} · {playerStatus(player.playerId)?.questionCount ?? 0}
                        </button>
                      ))}
                  </div>
                  {activeAsker && (
                    <div className="grid grid-cols-3 gap-2">
                      {(["yes", "no", "unsure"] as const).map((value) => (
                        <button
                          key={value}
                          type="button"
                          className={`min-h-touch rounded-xl border bg-panel font-bold hidden-mole-answer-${value}`}
                          onClick={() => {
                            answer(value);
                          }}
                        >
                          {answerLabels[value]}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    className={button.primary}
                    aria-expanded={choosingGuesser}
                    onClick={() => {
                      setChoosingGuesser(!choosingGuesser);
                      setActiveAsker(null);
                      void sound.play("tap");
                    }}
                  >
                    Word guessed
                  </button>
                  {choosingGuesser && (
                    <div className="grid grid-cols-2 gap-2" aria-label="Choose the guesser">
                      {activePlayers
                        .filter((player) => player.playerId !== self)
                        .map((player) => (
                          <button
                            key={player.playerId}
                            type="button"
                            className="min-h-touch rounded-xl border border-mole-crimson bg-panel font-semibold"
                            onClick={() => {
                              act({
                                type: "word_guessed",
                                round: 1,
                                questionSeq: view.questionSeq,
                                guesserId: player.playerId,
                              });
                              setChoosingGuesser(false);
                              void sound.play("cardFlip");
                            }}
                          >
                            {player.nickname}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {view.answers.length > 0 && (
                <ol className="grid gap-1" aria-label="Question answers">
                  {view.answers.slice(-2).map((item) => (
                    <li
                      key={item.seq}
                      className="flex min-h-8 items-center justify-between gap-3 rounded-lg bg-panel px-3 text-sm"
                    >
                      <span className="wrap-anywhere">{playerName(item.askerId)}</span>
                      <span className="font-bold">{answerLabels[item.answer]}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}

          {view.phase === "accusation_vote" && (
            <section className="grid gap-3">
              <div className="text-center">
                <h3 className="text-lg font-bold">Who steered the table?</h3>
                <p className="text-sm text-muted">
                  The Master votes too, but cannot be accused. Lock one player.
                </p>
                <p className="text-sm text-muted" aria-live="polite">
                  {view.voted.length}/{view.players.length} accusations locked
                  {view.myVote ? ` · Your pick: ${playerName(view.myVote)}` : ""}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {activePlayers
                  .filter((player) => player.playerId !== self)
                  .filter((player) => view.candidates.includes(player.playerId))
                  .map((player) => (
                    <button
                      key={player.playerId}
                      type="button"
                      className={`flex min-h-touch items-center gap-2 rounded-xl border p-2 text-left ${
                        view.myVote === player.playerId
                          ? "border-mole-crimson bg-panel"
                          : "border-muted bg-felt"
                      }`}
                      aria-label={`Accuse ${player.nickname}`}
                      aria-pressed={view.myVote === player.playerId}
                      disabled={view.myVote !== null}
                      onClick={() => {
                        act({ type: "accuse", round: 1, targetId: player.playerId });
                        void sound.play("voteLock");
                        haptic("turn");
                      }}
                    >
                      <AvatarImage
                        avatarSeed={player.avatarSeed}
                        size={40}
                        className="size-10 shrink-0 rounded-full"
                      />
                      <span className="min-w-0 truncate font-semibold">{player.nickname}</span>
                      {view.myVote === player.playerId && (
                        <LockKeyIcon size={18} className="ml-auto shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  ))}
              </div>
            </section>
          )}

          {view.phase === "result" && view.result && (
            <section className="grid gap-3 text-center">
              <OutcomeArt view={view} />
              <div className="rounded-2xl border border-mole-crimson/50 bg-panel p-4">
                <h3 className="text-xl font-bold">
                  {view.result.outcome === "citizens_win"
                    ? "The room caught the Mole."
                    : view.result.outcome === "mole_win"
                      ? "The Mole slipped away."
                      : view.result.outcome === "void"
                        ? "The round is void."
                        : "Time ran out. Everyone loses."}
                </h3>
                <p className="mt-2 text-sm text-muted">
                  Secret: <strong className="text-text">{view.result.secret}</strong>
                </p>
                <p className="text-sm text-warn">
                  Mole: {playerName(view.result.moleId)}
                  {view.result.followerId
                    ? ` · Follower: ${playerName(view.result.followerId)}`
                    : ""}
                </p>
                {view.result.accusedId && (
                  <p className="text-sm text-muted">Accused: {playerName(view.result.accusedId)}</p>
                )}
                <p className="text-sm font-semibold">
                  Winners: {view.result.winners.map(playerName).join(", ") || "Nobody"}
                </p>
              </div>
            </section>
          )}
        </m.div>
      </section>

      <BottomActionBar>
        {view.phase === "role_peek" ? (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            {playerStatus(self)?.ready ? "Role checked. Waiting for everyone…" : "Hold to reveal"}
          </p>
        ) : view.phase === "result" ? (
          isHost ? (
            <button type="button" className={button.primary} onClick={playAgain}>
              Play again
            </button>
          ) : (
            <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
              The host can start another round.
            </p>
          )
        ) : view.phase === "accusation_vote" ? (
          <p className="grid min-h-touch flex-1 place-items-center gap-1 text-center text-sm text-muted">
            <span>
              {view.myVote ? (
                <CheckIcon className="inline-block" size={18} aria-hidden="true" />
              ) : (
                <LockKeyIcon className="inline-block" size={18} aria-hidden="true" />
              )}{" "}
              {view.myVote ? "Accusation locked" : "Choose one player"}
            </span>
          </p>
        ) : (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            Keep the discussion on the call.
          </p>
        )}
      </BottomActionBar>
    </div>
  );
}
