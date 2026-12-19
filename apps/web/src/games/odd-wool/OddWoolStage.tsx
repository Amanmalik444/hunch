import { HostCommand } from "@mwp/core";
import type { GameStageProps } from "../catalog.ts";
import { viewSchema } from "@mwp/odd-wool/protocol";
import type { OddWoolView, Outcome, Phase } from "@mwp/odd-wool/protocol";
import {
  BottomActionBar,
  PhaseBanner,
  PressToRevealCard,
  SyncedCountdownBar,
  avatarUri,
  haptic,
} from "@mwp/ui";
import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { button } from "../../components/RoomFrame.tsx";
import { useSound } from "../../lib/sound.tsx";

const phaseNames: Record<Phase, string> = {
  peek: "Secret peek",
  clues: "Clue round",
  vote: "Make your pick",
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

type MascotMood = "idle" | "peeking" | "thinking" | "sweating" | "caught" | "victory";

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

function BlackSheepMascot({ mood }: { mood: MascotMood }) {
  return (
    <m.svg
      viewBox="0 0 120 90"
      className="mx-auto h-16 w-24"
      aria-hidden="true"
      animate={{
        y: mood === "peeking" ? -3 : 0,
        rotate: mood === "thinking" ? -5 : mood === "sweating" ? 4 : mood === "caught" ? -8 : 0,
        scale: mood === "victory" ? 1.08 : mood === "caught" ? 0.94 : 1,
      }}
      transition={{ type: "spring", stiffness: 340, damping: 24 }}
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
  const previousCue = useRef(`${view.round}:${view.phase}:${view.reveal?.outcome ?? ""}`);
  const activePlayers = snapshot.players.filter((player) =>
    view.players.some((gamePlayer) => gamePlayer.id === player.playerId),
  );
  const self = snapshot.selfId;
  const currentSpeaker = view.order[view.turn];
  const playerName = (id: string) =>
    snapshot.players.find((player) => player.playerId === id)?.nickname ?? "Player";
  const phaseKey = `${view.round}:${view.phase}:${view.reveal?.outcome ?? ""}`;
  const reveal = view.reveal;

  useEffect(() => {
    if (previousCue.current === phaseKey) return;
    previousCue.current = phaseKey;
    if (view.phase === "vote" || view.phase === "tiebreak") {
      void sound.play("voteLock");
      haptic("turn");
    } else if (view.phase === "result") {
      void sound.play(reveal?.outcome === "stolen" ? "victory" : "revealCaught");
      haptic("peek");
    }
  }, [phaseKey, reveal?.outcome, sound, view.phase]);

  const mood: MascotMood =
    view.phase === "result" && reveal?.outcome === "stolen"
      ? "victory"
      : view.phase === "result" && reveal?.outcome === "caught"
        ? "caught"
        : view.phase === "peek"
          ? "peeking"
          : view.phase === "vote" || view.phase === "tiebreak" || view.phase === "steal"
            ? "sweating"
            : view.phase === "clues"
              ? "thinking"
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

      <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <m.div
          key={`${view.round}:${view.phase}`}
          className="grid min-h-full content-start gap-3 pb-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 24 }}
        >
          <BlackSheepMascot mood={mood} />

          {view.phase === "peek" && (
            <div className="grid gap-2">
              <p className="text-center text-sm text-muted">
                Hold your card to peek. Release to hide it.
              </p>
              <PressToRevealCard
                label="Hold to peek"
                revealedLabel="Release to hide"
                onReveal={() => {
                  act({ type: "peeked", round: view.round });
                  void sound.play("peekHold");
                  haptic("peek");
                }}
              >
                <div className="grid justify-items-center gap-2 text-center">
                  <RoleEmblem role={view.me.role} />
                  <p className="text-xs font-bold tracking-widest text-muted uppercase">
                    {view.topic}
                  </p>
                  {view.me.role === "sheep" ? (
                    <>
                      <p className="text-2xl font-black">Black Sheep</p>
                      <p className="text-sm">Blank card. Listen closely to the clues.</p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-muted">
                        {view.me.role === "unknown" ? "Your word" : "Flock word"}
                      </p>
                      <p className="text-2xl font-black">{view.me.word}</p>
                      {view.me.secretIndex !== null && (
                        <p className="text-sm">
                          Grid spot {Math.floor(view.me.secretIndex / 4) + 1},{" "}
                          {(view.me.secretIndex % 4) + 1}
                        </p>
                      )}
                    </>
                  )}
                  {view.order[0] && (
                    <p className="text-sm text-muted">
                      First clue: <strong className="text-text">{playerName(view.order[0])}</strong>
                    </p>
                  )}
                </div>
              </PressToRevealCard>
              <p className="text-center text-sm text-muted" aria-live="polite">
                {view.peeked.length}/{activePlayers.length} have peeked
              </p>
            </div>
          )}

          {view.mode === "grid" && view.grid && view.phase !== "result" && (
            <section className="grid gap-2" aria-label="Word grid">
              <h3 className="text-sm font-semibold">The 16-word grid</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {view.grid.map((word, index) => (
                  <button
                    key={`${index}:${word}`}
                    type="button"
                    className={`min-h-touch min-w-0 rounded-lg border px-1 text-xs font-semibold ${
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

          {view.phase === "clues" && (
            <section className="grid justify-items-center gap-3 text-center">
              <p className="text-sm text-muted">{view.topic}</p>
              <p className="text-xl font-bold">
                {currentSpeaker === self
                  ? "Your turn to give a clue"
                  : `${playerName(currentSpeaker ?? "")} is giving a clue`}
              </p>
              <ol className="flex flex-wrap justify-center gap-2" aria-label="Clue order">
                {view.order.map((id, index) => (
                  <li
                    key={id}
                    className={`rounded-full px-3 py-1 text-sm ${
                      index === view.turn ? "bg-wool-gold text-ink" : "bg-panel text-muted"
                    }`}
                  >
                    {index + 1}. {playerName(id)}
                  </li>
                ))}
              </ol>
              {currentSpeaker === self && (
                <button
                  type="button"
                  className={button.primary}
                  onClick={() => {
                    act({ type: "clue_done", round: view.round, turn: view.turn });
                    void sound.play("tap");
                  }}
                >
                  Done giving clue
                </button>
              )}
              {currentSpeaker !== self && (
                <p className="text-sm text-muted">Give one clue out loud on your call.</p>
              )}
            </section>
          )}

          {(view.phase === "vote" || view.phase === "tiebreak") && (
            <section className="grid gap-3">
              <div className="text-center">
                <h3 className="text-lg font-bold">
                  {view.phase === "tiebreak" ? "Vote between the tied players" : "Who feels off?"}
                </h3>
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
                      <img
                        src={avatarUri(player.avatarSeed)}
                        alt=""
                        className="size-10 rounded-full"
                        width={40}
                        height={40}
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

          {view.phase === "result" && reveal && (
            <section className="grid gap-3">
              <h3 className="text-center text-lg font-bold">{outcomes[reveal.outcome]}</h3>
              <p className="text-center text-sm text-muted">
                Secret: <strong className="text-text">{reveal.secret}</strong>
                {reveal.spyWord && ` · Spy word: ${reveal.spyWord}`}
              </p>
              {view.votes && <VoteReveal votes={view.votes} playerName={playerName} />}
              <ol className="grid gap-2" aria-label="Final scores">
                {[...view.players]
                  .sort((a, b) => b.score - a.score)
                  .map((player) => (
                    <li
                      key={player.id}
                      className="flex min-h-touch items-center justify-between rounded-xl bg-panel px-3"
                    >
                      <span className="font-semibold">
                        {playerName(player.id)}
                        {reveal.imposters[player.id] ? " · Black Sheep" : ""}
                      </span>
                      <span className="font-mono font-bold">
                        {player.score} pts
                        {reveal.gains[player.id] ? ` (+${reveal.gains[player.id]})` : ""}
                      </span>
                    </li>
                  ))}
              </ol>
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
        ) : view.phase === "clues" && currentSpeaker !== self ? (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            Listen for the clue, then vote.
          </p>
        ) : view.phase === "vote" || view.phase === "tiebreak" ? (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            Votes stay secret until everyone has picked.
          </p>
        ) : view.phase === "steal" ? (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            {view.accused?.id === self
              ? "Choose one word before time runs out."
              : "One last guess…"}
          </p>
        ) : (
          <p className="grid min-h-touch flex-1 place-items-center text-center text-sm text-muted">
            Say a short clue. Don't say the word.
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
          className="flex items-center justify-between rounded-lg bg-panel px-3 py-2 text-sm"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(index * 0.12, 0.6) }}
        >
          <span>{playerName(voter)}</span>
          <span className="text-muted">voted for {playerName(target)}</span>
        </m.li>
      ))}
    </ol>
  );
}
