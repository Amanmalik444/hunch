import { INVALID_ACTION, at, registerGame } from "@mwp/core";
import type { RoomPlayer } from "@mwp/core";
import { seededRng } from "@mwp/core/testing";
import { describe, expect, it } from "vitest";
import { hiddenMole } from "./engine.ts";
import type { HiddenMoleState } from "./engine.ts";
import { FLIP_MS, GUESS_MS, PEEK_MS, defaultConfig, viewSchema } from "./protocol.ts";
import type { HiddenMoleAction, HiddenMoleConfig, HiddenMoleView } from "./protocol.ts";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function roomPlayers(count: number): RoomPlayer[] {
  return Array.from({ length: count }, (_, index) => ({
    playerId: uuid(index + 1),
    nickname: `P${index + 1}`,
    avatarSeed: `seed-${index}`,
  }));
}

function table(count: number, config: Partial<HiddenMoleConfig> = {}, seed = 1) {
  let now = 10_000;
  const rng = seededRng(seed);
  const full = { ...defaultConfig(), ...config };
  expect(hiddenMole.startError?.(count, full)).toBeNull();
  let state = hiddenMole.initGame(roomPlayers(count), full, { nowMs: now, rng });
  const self = {
    get state() {
      return state;
    },
    set state(next: HiddenMoleState) {
      state = next;
    },
    get now() {
      return now;
    },
    tick(ms: number) {
      now += ms;
    },
    setNow(ms: number) {
      now = ms;
    },
    attempt(playerId: string, action: HiddenMoleAction) {
      return hiddenMole.applyAction(state, playerId, action, { nowMs: now, rng });
    },
    act(playerId: string, action: HiddenMoleAction) {
      const result = self.attempt(playerId, action);
      if (!result.ok) throw new Error(result.reason);
      state = result.state;
      return state;
    },
    deadline() {
      state = hiddenMole.onDeadline(state, { nowMs: now, rng });
    },
    force() {
      state = hiddenMole.forceNextPhase(state, { nowMs: now, rng });
    },
    remove(playerId: string) {
      const next = hiddenMole.removePlayer?.(state, playerId, { nowMs: now, rng });
      if (next === null) return null;
      if (next === undefined) throw new Error("Missing removePlayer implementation");
      state = next;
      return next;
    },
    ids: () => state.players.map((player) => player.id),
    view: (id: string): HiddenMoleView => hiddenMole.projectStateForPlayer(state, id),
    startQuestions() {
      for (const id of self.ids()) self.act(id, { type: "role_ready", round: 1 });
      expect(state.phase).toBe("question_phase");
    },
    solve(guesserId?: string) {
      const guesser = guesserId ?? self.ids().find((id) => id !== state.masterId);
      if (!guesser) throw new Error("Missing guesser");
      self.act(state.masterId, {
        type: "word_guessed",
        round: 1,
        questionSeq: state.questionSeq,
        guesserId: guesser,
      });
    },
    toVote(guesserId?: string) {
      self.startQuestions();
      self.tick(10_000);
      self.solve(guesserId);
      self.tick(FLIP_MS);
      self.deadline();
      expect(state.phase).toBe("accusation_vote");
    },
  };
  return self;
}

function allVote(game: ReturnType<typeof table>, targetFor: (id: string) => string) {
  for (const id of game.ids()) {
    game.act(id, { type: "accuse", round: 1, targetId: targetFor(id) });
  }
}

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value !== null && typeof value === "object") {
    return Object.values(value).flatMap(strings);
  }
  return [];
}

describe("Hidden Mole setup", () => {
  it.each([4, 5, 6, 8, 10])("starts a %i-player game with one Master and Mole", (count) => {
    const game = table(count, {}, count);
    expect(game.state.phase).toBe("role_peek");
    expect(game.state.round).toBe(1);
    expect(game.state.endsAt).toBe(game.now + PEEK_MS);
    expect(game.ids()).toContain(game.state.masterId);
    expect(game.ids()).toContain(game.state.moleId);
    expect(game.state.masterId).not.toBe(game.state.moleId);
    expect(game.state.followerId).toBeNull();
  });

  it("adds one Follower only from six players", () => {
    const six = table(6, { follower: true }, 12);
    expect(six.state.followerId).not.toBeNull();
    expect(new Set([six.state.masterId, six.state.moleId, six.state.followerId]).size).toBe(3);
  });

  it("rejects Follower below six players", () => {
    expect(hiddenMole.startError?.(5, { ...defaultConfig(), follower: true })).toBe(
      "Follower needs 6 or more players",
    );
  });

  it("avoids recent secrets across replays and accepts missing history", () => {
    const players = roomPlayers(6);
    const rng = seededRng(30);
    let history: unknown;
    const used: string[] = [];
    for (let replay = 0; replay < 20; replay++) {
      const state = hiddenMole.initGame(players, defaultConfig(), { nowMs: replay, rng }, history);
      const latest = state.used.at(-1);
      if (!latest) throw new Error("Missing selected word ID");
      expect(used).not.toContain(latest);
      used.push(latest);
      history = hiddenMole.exportHistory?.(state);
    }
    expect(hiddenMole.initGame(players, defaultConfig(), { nowMs: 0, rng }, {}).used).toHaveLength(
      1,
    );
  });
});

describe("Hidden Mole timer and FSM", () => {
  it("moves from role peek to questioning after all acknowledgements", () => {
    const game = table(4);
    const a = at(game.ids(), 0);
    game.act(a, { type: "role_ready", round: 1 });
    expect(game.act(a, { type: "role_ready", round: 1 })).toBe(game.state);
    game.startQuestions();
    expect(game.state.endsAt).toBe(game.now + GUESS_MS);
    expect(game.view(at(game.ids(), 0)).timer).toMatchObject({
      kind: "guess",
      startedAt: game.now,
      endsAt: game.now + GUESS_MS,
      durationMs: GUESS_MS,
    });
  });

  it("calculates exact flip and equal discussion duration", () => {
    const game = table(5);
    game.startQuestions();
    game.tick(73_421);
    game.solve();
    expect(game.state.phase).toBe("word_solved_flip");
    expect(game.state.elapsedGuessMs).toBe(73_421);
    expect(game.state.discussionDurationMs).toBe(73_421);
    expect(game.state.endsAt).toBe(game.now + FLIP_MS);
    expect(game.state.accusationEndsAt).toBe(game.now + FLIP_MS + 73_421);
    game.tick(FLIP_MS);
    game.deadline();
    expect(game.state.phase).toBe("accusation_vote");
    expect(game.state.endsAt).toBe(game.now + 73_421);
    expect(game.view(game.state.masterId).timer).toMatchObject({
      kind: "accusation",
      durationMs: 73_421,
    });
  });

  it("clamps delayed solves to the five-minute guess window", () => {
    const game = table(4);
    game.startQuestions();
    game.tick(GUESS_MS + 10_000);
    game.solve();
    expect(game.state.phase).toBe("result");
    expect(game.state.result).toMatchObject({
      outcome: "everyone_loses",
      reason: "guess_timeout",
    });
  });

  it("rejects a late accusation and resolves using the already locked votes", () => {
    const game = table(4);
    game.toVote();
    const voter = at(game.ids(), 0);
    const target = game.ids().find((id) => id !== voter && id !== game.state.masterId);
    if (!target) throw new Error("Missing target");
    game.act(voter, { type: "accuse", round: 1, targetId: target });
    const duration = game.state.discussionDurationMs ?? 0;
    game.tick(duration);
    const late = game.ids().find((id) => id !== voter);
    if (!late) throw new Error("Missing late voter");
    game.act(late, { type: "accuse", round: 1, targetId: game.state.moleId });
    expect(game.state.phase).toBe("result");
  });

  it("makes timeout an everyone-loses result", () => {
    const game = table(4);
    game.startQuestions();
    game.tick(GUESS_MS);
    game.deadline();
    expect(game.state.phase).toBe("result");
    expect(game.state.result).toMatchObject({
      outcome: "everyone_loses",
      reason: "guess_timeout",
    });
    expect(hiddenMole.isGameOver(game.state)).toBe(true);
    expect(hiddenMole.nextDeadline(game.state)).toBeNull();
  });

  it("continues past 250 questions and keeps counters independent of the truncated log", () => {
    const game = table(4);
    game.startQuestions();
    const asker = game.ids().find((id) => id !== game.state.masterId);
    if (!asker) throw new Error("Missing asker");
    game.state = {
      ...game.state,
      questionSeq: 250,
      questionCounts: { [asker]: 250 },
      answers: Array.from({ length: 200 }, (_, index) => ({
        seq: index + 50,
        askerId: asker,
        answer: "yes" as const,
      })),
    };
    game.act(game.state.masterId, {
      type: "answer_question",
      round: 1,
      questionSeq: 250,
      askerId: asker,
      answer: "unsure",
    });
    expect(game.state.questionSeq).toBe(251);
    expect(game.state.questionCounts[asker]).toBe(251);
    expect(
      game.view(game.state.masterId).players.find((player) => player.id === asker),
    ).toMatchObject({ questionCount: 251 });
    expect(game.view(game.state.masterId).answers).toHaveLength(200);
  });

  it("resolves a vote and hides public vote targets until result", () => {
    const game = table(6, { follower: true });
    game.toVote();
    const citizen = game
      .ids()
      .find(
        (id) =>
          id !== game.state.masterId && id !== game.state.moleId && id !== game.state.followerId,
      );
    if (!citizen) throw new Error("Missing citizen");
    const masterView = game.view(game.state.masterId);
    expect(masterView.candidates).not.toContain(game.state.masterId);
    game.act(citizen, { type: "accuse", round: 1, targetId: game.state.moleId });
    expect(game.view(game.state.masterId).voted).toEqual([citizen]);
    expect(game.view(game.state.masterId).myVote).toBeNull();
    const fallback = game
      .ids()
      .find(
        (id) =>
          id !== game.state.masterId && id !== game.state.moleId && id !== game.state.followerId,
      );
    if (!fallback) throw new Error("Missing fallback target");
    for (const id of game.ids().filter((id) => id !== citizen)) {
      game.act(id, {
        type: "accuse",
        round: 1,
        targetId: id === game.state.moleId ? fallback : game.state.moleId,
      });
    }
    expect(game.state.result).toMatchObject({
      outcome: "citizens_win",
      reason: "mole_caught",
      accusedId: game.state.moleId,
    });
    expect(game.view(citizen).result?.votes).toEqual(game.state.result?.votes);
  });

  it("uses the guesser's vote to break a plurality tie", () => {
    const game = table(4, {}, 8);
    const citizens = game
      .ids()
      .filter((id) => id !== game.state.masterId && id !== game.state.moleId) as [string, string];
    const guesser = at(citizens, 0);
    const tiedCitizen = at(citizens, 1);
    game.toVote(guesser);
    const votes = new Map([
      [game.state.masterId, game.state.moleId],
      [guesser, tiedCitizen],
      [game.state.moleId, tiedCitizen],
      [tiedCitizen, game.state.moleId],
    ]);
    for (const id of game.ids()) {
      const target = votes.get(id);
      if (!target) throw new Error("Missing tie vote");
      game.act(id, { type: "accuse", round: 1, targetId: target });
    }
    expect(game.state.result?.reason).toBe("guesser_tiebreak");
  });

  it("rejects duplicate, stale, wrong-role, and self actions idempotently", () => {
    const game = table(5);
    const resting = game.state;
    const readyPlayer = at(game.ids(), 0);
    expect(game.act(readyPlayer, { type: "role_ready", round: 1 })).not.toBe(resting);
    const afterReady = game.state;
    const citizen = game.ids().find((id) => id !== game.state.masterId);
    if (!citizen) throw new Error("Missing citizen");
    expect(
      game.attempt(citizen, {
        type: "answer_question",
        round: 1,
        questionSeq: 0,
        askerId: citizen,
        answer: "yes",
      }),
    ).toEqual({ ok: true, state: afterReady });
    game.startQuestions();
    expect(
      game.attempt(citizen, {
        type: "answer_question",
        round: 1,
        questionSeq: 0,
        askerId: citizen,
        answer: "yes",
      }),
    ).toEqual({ ok: false, reason: "Only the Master can answer questions" });
    game.act(game.state.masterId, {
      type: "answer_question",
      round: 1,
      questionSeq: 0,
      askerId: citizen,
      answer: "yes",
    });
    const answered = game.state;
    expect(
      game.act(game.state.masterId, {
        type: "answer_question",
        round: 1,
        questionSeq: 0,
        askerId: citizen,
        answer: "no",
      }),
    ).toBe(answered);
    game.toVote();
    expect(game.attempt(citizen, { type: "accuse", round: 1, targetId: citizen })).toEqual({
      ok: false,
      reason: "You can't accuse yourself",
    });
  });

  it("lets the host force every phase without inventing a solved word", () => {
    const game = table(5);
    game.force();
    expect(game.state.phase).toBe("question_phase");
    game.force();
    expect(game.state.result).toMatchObject({ outcome: "everyone_loses", reason: "guess_timeout" });
  });
});

describe("Hidden Mole privacy", () => {
  it.each([4, 6, 10])("projects %i-player roles and secrets without leaks", (count) => {
    const game = table(count, { follower: count >= 6 }, count + 50);
    const states = [game.state];
    game.startQuestions();
    states.push(game.state);
    game.tick(20_000);
    const asker = game.ids().find((id) => id !== game.state.masterId);
    if (!asker) throw new Error("Missing asker");
    game.act(game.state.masterId, {
      type: "answer_question",
      round: 1,
      questionSeq: 0,
      askerId: asker,
      answer: "yes",
    });
    states.push(game.state);
    game.solve();
    states.push(game.state);
    game.tick(FLIP_MS);
    game.deadline();
    states.push(game.state);
    for (const state of states) {
      for (const id of game.ids()) {
        const view = hiddenMole.projectStateForPlayer(state, id);
        expect(viewSchema.parse(view)).toEqual(view);
        const visible = strings(view);
        if (id === state.masterId || id === state.moleId) expect(visible).toContain(state.secret);
        else expect(visible).not.toContain(state.secret);
        if (id !== state.followerId && state.phase !== "result") {
          expect(view.me.knownMoleId).toBeNull();
        }
        expect(Object.hasOwn(view, "state")).toBe(false);
        expect(Object.hasOwn(view, "roles")).toBe(false);
      }
    }
  });

  it("keeps Master, Mole, Follower, and Citizen knowledge distinct at result", () => {
    const game = table(7, { follower: true }, 99);
    game.startQuestions();
    game.force();
    const master = game.view(game.state.masterId);
    const mole = game.view(game.state.moleId);
    const follower = game.view(game.state.followerId ?? "");
    const citizenId = game
      .ids()
      .find(
        (id) =>
          id !== game.state.masterId && id !== game.state.moleId && id !== game.state.followerId,
      );
    if (!citizenId) throw new Error("Missing citizen");
    const citizen = game.view(citizenId);
    expect(master.me).toMatchObject({ role: "master", secret: game.state.secret });
    expect(mole.me).toMatchObject({ role: "mole", secret: game.state.secret });
    expect(follower.me).toMatchObject({ role: "follower", knownMoleId: game.state.moleId });
    expect(citizen.me).toMatchObject({
      role: "citizen",
      secret: game.state.secret,
      knownMoleId: game.state.moleId,
    });
  });
});

describe("Hidden Mole removals and settings", () => {
  it("ends when the Master, Mole, or Follower leaves", () => {
    for (const role of ["masterId", "moleId", "followerId"] as const) {
      const game = table(6, { follower: true });
      const playerId = game.state[role];
      if (!playerId) continue;
      expect(game.remove(playerId)).toBeNull();
    }
  });

  it("removes a Citizen safely and resolves when all remaining voters are done", () => {
    const game = table(5);
    game.toVote();
    const citizen = game.ids().find((id) => id !== game.state.masterId && id !== game.state.moleId);
    if (!citizen) throw new Error("Missing citizen");
    game.remove(citizen);
    expect(game.state.players).toHaveLength(4);
    allVote(game, (id) =>
      id === game.state.moleId
        ? (game.ids().find((candidate) => candidate !== id && candidate !== game.state.masterId) ??
          game.state.masterId)
        : game.state.moleId,
    );
    expect(game.state.phase).toBe("result");
  });

  it("strictly validates settings and actions through the registry", () => {
    const registered = registerGame(hiddenMole);
    const config = defaultConfig();
    expect(registered.parseConfig(config)).toEqual({ ok: true, value: config });
    expect(registered.parseConfig({ ...config, extra: true })).toEqual({
      ok: false,
      reason: 'Unrecognized key: "extra"',
    });
    const game = table(4);
    for (const action of [
      { type: "role_ready" },
      { type: "role_ready", round: 1, extra: true },
      { type: "accuse", round: 1, targetId: "nope" },
    ]) {
      expect(
        registered.apply(game.state, game.state.masterId, action, {
          nowMs: game.now,
          rng: seededRng(1),
        }),
      ).toEqual({ ok: false, reason: INVALID_ACTION });
    }
  });
});
