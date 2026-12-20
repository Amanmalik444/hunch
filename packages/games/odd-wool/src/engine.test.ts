import { INVALID_ACTION, at, registerGame } from "@mwp/core";
import type { RoomPlayer } from "@mwp/core";
import { seededRng } from "@mwp/core/testing";
import { describe, expect, it } from "vitest";
import { oddWool } from "./engine.ts";
import type { OddWoolState } from "./engine.ts";
import {
  PEEK_MS,
  STEAL_MS,
  TIEBREAK_MS,
  defaultConfig,
  parseCustomPack,
  viewSchema,
} from "./protocol.ts";
import type { Mode, OddWoolAction, OddWoolConfig, OddWoolView } from "./protocol.ts";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function roomPlayers(count: number): RoomPlayer[] {
  return Array.from({ length: count }, (_, index) => ({
    playerId: uuid(index + 1),
    nickname: `P${index + 1}`,
    avatarSeed: `seed-${index}`,
  }));
}

const CUSTOM = [
  "Chai / Filter Coffee",
  "Maggi / Pasta",
  "Golgappa, Momos, Samosa, Jalebi, Kulfi, Rajma, Dosa, Poha",
  "Biryani, Pakora, Paratha, Lassi, Idli, Chole, Khichdi, Halwa",
].join("\n");

function table(count: number, config: Partial<OddWoolConfig> = {}, seed = 1) {
  let now = 10_000;
  const rng = seededRng(seed);
  const ctx = () => ({ nowMs: now, rng });
  const full: OddWoolConfig = { ...defaultConfig(), ...config };
  expect(oddWool.startError?.(count, full)).toBeNull();
  let state = oddWool.initGame(roomPlayers(count), full, ctx());
  const self = {
    get state() {
      return state;
    },
    set state(next: OddWoolState) {
      state = next;
    },
    get now() {
      return now;
    },
    tick(ms: number) {
      now += ms;
    },
    attempt(playerId: string, action: OddWoolAction) {
      return oddWool.applyAction(state, playerId, action, ctx());
    },
    act(playerId: string, action: OddWoolAction) {
      const result = self.attempt(playerId, action);
      if (!result.ok) throw new Error(result.reason);
      state = result.state;
      return state;
    },
    deadline() {
      state = oddWool.onDeadline(state, ctx());
    },
    force() {
      state = oddWool.forceNextPhase(state, ctx());
    },
    remove(playerId: string) {
      const next = oddWool.removePlayer?.(state, playerId, ctx());
      if (next) state = next;
      return next;
    },
    ids: () => state.players.map((player) => player.id),
    imposters: () => self.ids().filter((id) => Object.hasOwn(state.imposters, id)),
    flock: () => self.ids().filter((id) => !Object.hasOwn(state.imposters, id)),
    score: (id: string) => state.players.find((player) => player.id === id)?.score,
    view: (id: string): OddWoolView => oddWool.projectStateForPlayer(state, id),
    peekAll() {
      for (const id of self.ids()) self.act(id, { type: "peeked", round: state.round });
    },
    cluesAll() {
      while (state.phase === "clues") {
        self.act(at(state.order, state.turn), {
          type: "clue_done",
          round: state.round,
          turn: state.turn,
        });
      }
    },
    toVote() {
      self.peekAll();
      self.cluesAll();
      expect(state.phase).toBe("vote");
    },
    vote(choices: Record<string, string>) {
      const stage = state.phase;
      if (stage !== "vote" && stage !== "tiebreak") throw new Error(`Cannot vote in ${stage}`);
      for (const [voter, target] of Object.entries(choices)) {
        self.act(voter, { type: "vote", round: state.round, stage, target });
      }
    },
    /** The Flock votes for the first Black Sheep; the Black Sheep vote for a Flock member. */
    catchImposter() {
      const target = at(self.imposters(), 0);
      const scapegoat = at(self.flock(), 0);
      self.vote(
        Object.fromEntries(
          self.ids().map((id) => [id, Object.hasOwn(state.imposters, id) ? scapegoat : target]),
        ),
      );
    },
    /** Everyone piles onto one Flock member, who votes for another. */
    missImposter() {
      const [scapegoat, other] = self.flock();
      if (scapegoat === undefined || other === undefined) throw new Error("Need two Flock");
      self.vote(
        Object.fromEntries(self.ids().map((id) => [id, id === scapegoat ? other : scapegoat])),
      );
    },
    readyAll() {
      for (const id of self.ids()) self.act(id, { type: "next", round: state.round });
    },
  };
  return self;
}

/** Every string inside a projected view, so tests can look for exact secret words. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => [key, ...strings(item)]);
  }
  return [];
}

const MODES: Mode[] = ["grid", "close", "blind"];
const COUNTS = [3, 5, 7, 10];

describe("Odd Wool setup", () => {
  it("weights recent Black Sheep less, while keeping everyone eligible", () => {
    const players = roomPlayers(5);
    const recent = uuid(1);
    const history = Array.from({ length: 5 }, () => [recent]);
    const rng = seededRng(42);
    const counts = new Map(players.map((player) => [player.playerId, 0]));
    for (let i = 0; i < 2000; i++) {
      const state = oddWool.initGame(players, defaultConfig(), { nowMs: 0, rng }, history);
      const id = Object.keys(state.imposters)[0];
      if (!id) throw new Error("Missing Black Sheep");
      counts.set(id, (counts.get(id) ?? 0) + 1);
      expect(JSON.stringify(oddWool.projectStateForPlayer(state, uuid(2)))).not.toContain(
        "roleHistory",
      );
    }
    expect(counts.get(recent)).toBeGreaterThan(0);
    expect(counts.get(recent)).toBeLessThan((counts.get(uuid(2)) ?? 0) / 5);
  });

  it("carries bounded history between games and handles two distinct imposters", () => {
    const players = roomPlayers(7);
    const rng = seededRng(13);
    const ctx = { nowMs: 0, rng };
    const config = {
      ...defaultConfig(),
      mode: "close" as const,
      imposters: "spy_and_blind" as const,
    };
    let history: unknown;
    for (let i = 0; i < 15; i++) {
      const state = oddWool.initGame(players, config, ctx, history);
      expect(Object.keys(state.imposters)).toHaveLength(2);
      expect(Object.values(state.imposters).sort()).toEqual(["sheep", "spy"]);
      history = oddWool.exportHistory?.(state);
    }
    if (
      history === null ||
      typeof history !== "object" ||
      !("roleHistory" in history) ||
      !Array.isArray(history.roleHistory) ||
      !("used" in history) ||
      !Array.isArray(history.used)
    ) {
      throw new Error("Game history was not exported");
    }
    expect(history.roleHistory).toHaveLength(10);
  });

  it("avoids recent content across room replays and accepts legacy room history", () => {
    const players = roomPlayers(5);
    const recent: string[] = [];
    let history: unknown;
    for (let replay = 0; replay < 20; replay++) {
      const state = oddWool.initGame(
        players,
        defaultConfig(),
        { nowMs: replay, rng: seededRng(31) },
        history,
      );
      const key = state.used.at(-1);
      expect(key).toBeDefined();
      if (key !== undefined) {
        expect(recent).not.toContain(key);
        recent.push(key);
      }
      expect(state.used.length).toBeLessThanOrEqual(24);
      history = oddWool.exportHistory?.(state);
    }

    const priorRoles = [[uuid(1)]];
    const legacy = oddWool.initGame(
      players,
      defaultConfig(),
      { nowMs: 0, rng: seededRng(31) },
      priorRoles,
    );
    expect(legacy.roleHistory.slice(0, priorRoles.length)).toEqual(priorRoles);

    const missingContentHistory = oddWool.initGame(
      players,
      defaultConfig(),
      { nowMs: 0, rng: seededRng(31) },
      { roleHistory: priorRoles },
    );
    expect(missingContentHistory.roleHistory.slice(0, priorRoles.length)).toEqual(priorRoles);
    expect(missingContentHistory.used).toHaveLength(1);
  });

  it.each(MODES.flatMap((mode) => COUNTS.map((count) => [mode, count] as const)))(
    "%s mode with %i players deals one Black Sheep by default",
    (mode, count) => {
      const game = table(count, { mode });
      const { state } = game;
      expect(state.phase).toBe("peek");
      expect(state.round).toBe(1);
      expect(state.endsAt).toBe(game.now + PEEK_MS);
      expect(game.imposters()).toHaveLength(1);
      expect([...state.order].sort()).toEqual([...game.ids()].sort());
      const start = game.ids().indexOf(at(state.order, 0));
      expect(state.order).toEqual([...game.ids().slice(start), ...game.ids().slice(0, start)]);
      const role = state.imposters[at(state.order, 0)];
      if (mode !== "grid") expect(role).not.toBe("sheep");
      if (mode === "grid") {
        expect(state.grid).toHaveLength(16);
        expect(state.grid?.[state.secretIndex ?? -1]).toBe(state.secret);
        expect(state.options).toEqual(state.grid);
      } else {
        expect(state.options).toHaveLength(8);
        expect(state.options).toContain(state.secret);
      }
      if (mode === "close") {
        expect(state.spyWord).not.toBeNull();
        expect(state.options).not.toContain(state.spyWord);
      }
    },
  );

  it("deals two Black Sheep, or a Spy plus a Blank Card, from 7 players", () => {
    for (const count of [7, 10]) {
      expect(table(count, { imposters: "two" }).imposters()).toHaveLength(2);
      const mixed = table(count, { mode: "close", imposters: "spy_and_blind" });
      expect(Object.values(mixed.state.imposters).sort()).toEqual(["sheep", "spy"]);
      expect(mixed.state.imposters[at(mixed.state.order, 0)]).not.toBe("sheep");
    }
  });

  it("explains why a setup cannot start", () => {
    const config = defaultConfig();
    const startError = (count: number, overrides: Partial<OddWoolConfig>) =>
      oddWool.startError?.(count, { ...config, ...overrides });
    expect(startError(6, { imposters: "two" })).toBe("2 Black Sheep needs 7 or more players");
    expect(startError(8, { imposters: "spy_and_blind" })).toBe(
      "Spy + Blank Card only works in Close Words mode",
    );
    expect(startError(5, { pack: "custom", custom: "Chai, Coffee" })).toBe(
      "Word Grid needs at least 16 custom words (you have 2)",
    );
    expect(startError(5, { pack: "custom", mode: "close", custom: "a, b, c, d, e, f, g, h" })).toBe(
      "Close Words needs at least one pair, like Chai / Coffee",
    );
    expect(startError(5, { pack: "custom", mode: "blind", custom: CUSTOM })).toBeNull();
  });

  it("does not repeat a topic or pair within a game", () => {
    for (const mode of MODES) {
      const game = table(4, { mode, rounds: 10 }, 3);
      for (let round = 1; round < 10; round++) {
        game.force();
        game.force();
        game.force();
        if (game.state.phase === "steal") game.force();
        expect(game.state.phase).toBe("result");
        game.readyAll();
      }
      expect(game.state.round).toBe(10);
      expect(new Set(game.state.used).size).toBe(10);
      expect(game.state.roleHistory).toHaveLength(10);
      expect(game.state.roleHistory.at(-1)).toEqual(game.imposters());
    }
  });
});

describe("Odd Wool rounds", () => {
  it.each(MODES.flatMap((mode) => COUNTS.map((count) => [mode, count] as const)))(
    "%s mode with %i players plays a caught round and an escaped round",
    (mode, count) => {
      const game = table(count, { mode, rounds: 2 }, count);
      game.peekAll();
      expect(game.state.phase).toBe("clues");
      expect(game.state.endsAt).toBe(game.now + 30_000);
      game.cluesAll();
      expect(game.state.phase).toBe("vote");
      expect(game.state.endsAt).toBe(game.now + 120_000);

      const sheep = at(game.imposters(), 0);
      game.catchImposter();
      expect(game.state.phase).toBe("steal");
      expect(game.state.accused).toBe(sheep);
      expect(game.state.endsAt).toBe(game.now + STEAL_MS);
      const wrong = game.state.options.find((word) => word !== game.state.secret) ?? "";
      game.act(sheep, { type: "guess", round: 1, word: wrong });
      expect(game.state.phase).toBe("result");
      expect(game.state.outcome).toBe("caught");
      for (const id of game.flock()) expect(game.score(id)).toBe(2);
      expect(game.score(sheep)).toBe(0);
      expect(oddWool.isGameOver(game.state)).toBe(false);

      game.readyAll();
      expect(game.state.round).toBe(2);
      expect(game.state.phase).toBe("peek");
      const before = new Map(game.ids().map((id) => [id, game.score(id) ?? 0]));
      game.toVote();
      game.missImposter();
      expect(game.state.phase).toBe("result");
      expect(game.state.outcome).toBe("wrong_pick");
      for (const id of game.imposters()) expect(game.score(id)).toBe((before.get(id) ?? 0) + 2);
      for (const id of game.flock()) expect(game.score(id)).toBe(before.get(id));
      expect(oddWool.isGameOver(game.state)).toBe(true);
      expect(oddWool.nextDeadline(game.state)).toBeNull();
      expect(game.view(at(game.ids(), 0)).final).toBe(true);
    },
  );

  it("rewards a correct steal to every Black Sheep", () => {
    const game = table(8, { mode: "close", imposters: "two" }, 5);
    game.toVote();
    game.catchImposter();
    const accused = game.state.accused ?? "";
    game.act(accused, { type: "guess", round: 1, word: game.state.secret });
    expect(game.state.outcome).toBe("stolen");
    for (const id of game.imposters()) expect(game.score(id)).toBe(1);
    for (const id of game.flock()) expect(game.score(id)).toBe(0);
  });

  it("only the caught player can steal, and only with a word on screen", () => {
    const game = table(5, { mode: "blind" }, 2);
    game.toVote();
    game.catchImposter();
    const flock = at(game.flock(), 0);
    expect(game.attempt(flock, { type: "guess", round: 1, word: game.state.secret })).toEqual({
      ok: false,
      reason: "Only the caught player can steal the word",
    });
    const accused = game.state.accused ?? "";
    expect(game.attempt(accused, { type: "guess", round: 1, word: "Not An Option" })).toEqual({
      ok: false,
      reason: "Pick one of the words on screen",
    });
  });

  it("breaks a tie with a second vote among the tied players", () => {
    const game = table(4, { mode: "grid" }, 11);
    game.toVote();
    const [a, b, c, d] = game.ids() as [string, string, string, string];
    game.vote({ [a]: b, [b]: a, [c]: a, [d]: b });
    expect(game.state.phase).toBe("tiebreak");
    expect(game.state.candidates).toEqual([a, b]);
    expect(game.state.endsAt).toBe(game.now + TIEBREAK_MS);
    expect(game.view(c).votes).toEqual({ [a]: b, [b]: a, [c]: a, [d]: b });
    expect(game.attempt(c, { type: "vote", round: 1, stage: "tiebreak", target: d })).toEqual({
      ok: false,
      reason: "Pick one of the tied players",
    });
    game.vote({ [a]: b, [b]: a, [c]: a, [d]: a });
    expect(game.state.accused).toBe(a);
    expect(game.state.phase).toBe(Object.hasOwn(game.state.imposters, a) ? "steal" : "result");
  });

  it("lets every Black Sheep escape when the tiebreak ties again", () => {
    const game = table(4, { mode: "blind" }, 12);
    game.toVote();
    const [a, b, c, d] = game.ids() as [string, string, string, string];
    game.vote({ [a]: b, [b]: a, [c]: a, [d]: b });
    game.vote({ [a]: b, [b]: a, [c]: a, [d]: b });
    expect(game.state.phase).toBe("result");
    expect(game.state.outcome).toBe("tie");
    expect(game.state.accused).toBeNull();
    for (const id of game.imposters()) expect(game.score(id)).toBe(2);
  });

  it("ignores duplicate and late taps", () => {
    const game = table(5, { mode: "close" }, 4);
    const [a, b, c] = game.ids() as [string, string, string];
    game.act(a, { type: "peeked", round: 1 });
    const peeked = game.state;
    expect(game.act(a, { type: "peeked", round: 1 })).toBe(peeked);
    expect(game.act(a, { type: "peeked", round: 2 })).toBe(peeked);
    expect(game.act(a, { type: "vote", round: 1, stage: "vote", target: b })).toBe(peeked);
    game.peekAll();
    const speaker = at(game.state.order, 0);
    game.act(speaker, { type: "clue_done", round: 1, turn: 0 });
    const afterTurn = game.state;
    expect(game.act(speaker, { type: "clue_done", round: 1, turn: 0 })).toBe(afterTurn);
    expect(game.attempt(speaker, { type: "clue_done", round: 1, turn: 1 })).toEqual({
      ok: false,
      reason: "Only the player giving a clue can end it",
    });
    game.cluesAll();
    game.act(a, { type: "vote", round: 1, stage: "vote", target: b });
    const voted = game.state;
    expect(game.act(a, { type: "vote", round: 1, stage: "vote", target: b })).toBe(voted);
    expect(game.act(a, { type: "vote", round: 1, stage: "tiebreak", target: c })).toBe(voted);
    game.act(a, { type: "vote", round: 1, stage: "vote", target: c });
    expect(game.state.votes[a]).toBe(c);
    expect(game.attempt(a, { type: "vote", round: 1, stage: "vote", target: a })).toEqual({
      ok: false,
      reason: "You can't vote for yourself",
    });
    expect(game.attempt(a, { type: "vote", round: 1, stage: "vote", target: uuid(99) })).toEqual({
      ok: false,
      reason: "Pick someone who is still playing",
    });
    expect(game.attempt(uuid(99), { type: "peeked", round: 1 })).toEqual({
      ok: false,
      reason: "You're not in this game",
    });
    const resting = game.state;
    expect(game.act(a, { type: "next", round: 1 })).toBe(resting);
    expect(game.act(a, { type: "guess", round: 1, word: "Chai" })).toBe(resting);
  });

  it("moves on when timers run out", () => {
    const game = table(4, { mode: "grid", clueSeconds: 15, voteSeconds: 60 }, 6);
    expect(oddWool.nextDeadline(game.state)).toBe(game.now + PEEK_MS);
    game.tick(PEEK_MS);
    game.deadline();
    expect(game.state.phase).toBe("clues");
    for (let turn = 1; turn < 4; turn++) {
      game.tick(15_000);
      game.deadline();
      expect(game.state.turn).toBe(turn);
    }
    game.tick(15_000);
    game.deadline();
    expect(game.state.phase).toBe("vote");
    expect(oddWool.nextDeadline(game.state)).toBe(game.now + 60_000);
    game.tick(60_000);
    game.deadline();
    expect(game.state.outcome).toBe("no_votes");
    for (const id of game.imposters()) expect(game.score(id)).toBe(2);
  });

  it("resolves a timed-out vote with the votes cast so far", () => {
    const game = table(5, { mode: "blind" }, 8);
    game.toVote();
    const sheep = at(game.imposters(), 0);
    const [first, second] = game.flock() as [string, string];
    game.vote({ [first]: sheep, [second]: sheep });
    game.deadline();
    expect(game.state.phase).toBe("steal");
    game.tick(STEAL_MS);
    game.deadline();
    expect(game.state.outcome).toBe("caught");
    expect(game.state.guess).toBeNull();
    expect(game.score(first)).toBe(2);
    expect(game.score(sheep)).toBe(0);
    for (const id of game.flock().slice(2)) expect(game.score(id)).toBe(1);
  });

  it("lets the host force every phase forward", () => {
    const game = table(5, { mode: "close", rounds: 2 }, 9);
    game.force();
    expect(game.state.phase).toBe("clues");
    game.force();
    expect(game.state.phase).toBe("vote");
    const sheep = at(game.imposters(), 0);
    game.act(at(game.flock(), 0), { type: "vote", round: 1, stage: "vote", target: sheep });
    game.force();
    expect(game.state.phase).toBe("steal");
    game.force();
    expect(game.state.outcome).toBe("caught");
    game.force();
    expect(game.state.round).toBe(2);
    expect(game.state.phase).toBe("peek");
    game.force();
    game.force();
    game.force();
    expect(game.state.outcome).toBe("no_votes");
    const over = game.state;
    game.force();
    expect(game.state).toBe(over);
  });
});

describe("Odd Wool players leaving", () => {
  it("ends the game below three players", () => {
    const game = table(3);
    expect(game.remove(at(game.ids(), 0))).toBeNull();
  });

  it("voids the round when a Black Sheep leaves", () => {
    const game = table(5, { mode: "grid" }, 13);
    game.toVote();
    game.remove(at(game.imposters(), 0));
    expect(game.state.phase).toBe("result");
    expect(game.state.outcome).toBe("void");
    for (const id of game.ids()) expect(game.score(id)).toBe(0);
  });

  it("keeps the clue order moving when the speaker or an earlier speaker leaves", () => {
    const game = table(6, { mode: "grid" }, 14);
    const [first, second, third, fourth, , last] = game.state.order as [
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    game.state = { ...game.state, imposters: { [last]: "sheep" } };
    game.peekAll();
    game.act(first, { type: "clue_done", round: 1, turn: 0 });
    game.act(second, { type: "clue_done", round: 1, turn: 1 });
    game.tick(5_000);
    game.remove(third);
    expect(game.state.turn).toBe(2);
    expect(at(game.state.order, 2)).toBe(fourth);
    expect(game.state.endsAt).toBe(game.now + 30_000);
    game.remove(first);
    expect(game.state.turn).toBe(1);
    expect(at(game.state.order, game.state.turn)).toBe(fourth);
    game.cluesAll();
    expect(game.state.phase).toBe("vote");
  });

  it("drops votes for a departed player and resolves once the rest have voted", () => {
    const game = table(5, { mode: "close" }, 15);
    game.toVote();
    const [leaver, voter, ...others] = game.flock() as [string, string, ...string[]];
    game.act(voter, { type: "vote", round: 1, stage: "vote", target: leaver });
    game.remove(leaver);
    expect(game.state.votes[voter]).toBeUndefined();
    const sheep = at(game.imposters(), 0);
    game.vote(Object.fromEntries([voter, ...others].map((id) => [id, sheep])));
    game.act(sheep, { type: "vote", round: 1, stage: "vote", target: voter });
    expect(game.state.phase).toBe("steal");
  });

  it("accuses the other tied player when one of them leaves the tiebreak", () => {
    const game = table(5, { mode: "grid" }, 16);
    game.toVote();
    const sheep = at(game.imposters(), 0);
    const [a, b, c, d] = game.flock() as [string, string, string, string];
    game.vote({ [a]: sheep, [b]: sheep, [c]: d, [d]: c, [sheep]: d });
    expect(game.state.candidates).toEqual(game.ids().filter((id) => id === sheep || id === d));
    game.remove(d);
    expect(game.state.accused).toBe(sheep);
    expect(game.state.phase).toBe("steal");
  });

  it("starts the next round when the last unready player leaves the result", () => {
    const game = table(4, { mode: "blind", rounds: 3 }, 17);
    game.force();
    game.force();
    game.force();
    const [first, second, third, fourth] = game.ids() as [string, string, string, string];
    for (const id of [first, second, third]) game.act(id, { type: "next", round: 1 });
    game.remove(fourth);
    expect(game.state.round).toBe(2);
    expect(game.state.players).toHaveLength(3);
  });
});

describe("Odd Wool privacy", () => {
  /** States in every phase before the result, reached through real actions. */
  function journey(mode: Mode, count: number, seed: number, extra: Partial<OddWoolConfig> = {}) {
    const game = table(count, { mode, ...extra }, seed);
    const states: OddWoolState[] = [game.state];
    game.peekAll();
    states.push(game.state);
    game.act(at(game.state.order, 0), { type: "clue_done", round: 1, turn: 0 });
    states.push(game.state);
    game.cluesAll();
    const [a, b] = game.ids() as [string, string];
    game.act(a, { type: "vote", round: 1, stage: "vote", target: b });
    states.push(game.state);
    return { game, states };
  }

  it.each(MODES.flatMap((mode) => COUNTS.map((count) => [mode, count] as const)))(
    "%s mode with %i players never shows a Black Sheep the secret",
    (mode, count) => {
      const extra: Partial<OddWoolConfig> = count >= 7 ? { imposters: "two" } : {};
      const { game, states } = journey(mode, count, count * 7, extra);
      for (const state of states) {
        for (const { id } of state.players) {
          const view = oddWool.projectStateForPlayer(state, id);
          expect(viewSchema.parse(view)).toEqual(view);
          expect(view.reveal).toBeNull();
          const words = strings(view);
          const role = state.imposters[id];
          if (role === "sheep") {
            expect(view.me).toEqual({ role: "sheep", word: null, secretIndex: null });
            if (mode !== "grid") expect(words).not.toContain(state.secret);
          }
          if (role === "spy") {
            expect(view.me).toEqual({ role: "unknown", word: state.spyWord, secretIndex: null });
            expect(words).not.toContain(state.secret);
          }
          if (role === undefined && mode === "close") {
            expect(view.me).toEqual({ role: "unknown", word: state.secret, secretIndex: null });
            expect(words).not.toContain(state.spyWord);
          }
          if (role === undefined && mode !== "close") expect(view.me.word).toBe(state.secret);
        }
      }
      expect(game.state.phase).toBe("vote");
    },
  );

  it("shows a grid Black Sheep the same thing whichever word is secret", () => {
    const { states } = journey("grid", 5, 21);
    for (const state of states) {
      const sheep = Object.keys(state.imposters)[0] ?? "";
      const views = (state.grid ?? []).map((secret, secretIndex) =>
        JSON.stringify(oddWool.projectStateForPlayer({ ...state, secret, secretIndex }, sheep)),
      );
      expect(views).toHaveLength(16);
      expect(new Set(views).size).toBe(1);
    }
  });

  it("shows a Blank Card the same thing whichever option is secret", () => {
    const { states } = journey("blind", 5, 22);
    for (const state of states) {
      const sheep = Object.keys(state.imposters)[0] ?? "";
      const views = state.options.map((secret) =>
        JSON.stringify(oddWool.projectStateForPlayer({ ...state, secret }, sheep)),
      );
      expect(new Set(views).size).toBe(1);
    }
  });

  it.each(MODES)("%s mode never reveals who else is the Black Sheep or Spy", (mode) => {
    const { states } = journey(mode, 6, 23);
    for (const state of states) {
      const role = Object.values(state.imposters)[0] ?? "sheep";
      const [starter, ...rest] = state.order;
      for (const observer of state.order) {
        // A blank card never opens the clues, so it may sit on anyone but the starter.
        const seats = (role === "sheep" && mode !== "grid" ? rest : [starter, ...rest]).filter(
          (id): id is string => id !== undefined && id !== observer,
        );
        const views = seats.map((seat) =>
          JSON.stringify(
            oddWool.projectStateForPlayer({ ...state, imposters: { [seat]: role } }, observer),
          ),
        );
        expect(new Set(views).size).toBe(1);
      }
    }
  });

  it("hides who voted for whom until the vote resolves", () => {
    const game = table(5, { mode: "grid" }, 24);
    game.toVote();
    const [a, b, c, d] = game.ids() as [string, string, string, string];
    game.act(a, { type: "vote", round: 1, stage: "vote", target: b });
    const first = JSON.stringify(game.view(c));
    const other = oddWool.projectStateForPlayer({ ...game.state, votes: { [a]: d } }, c);
    expect(JSON.stringify(other)).toBe(first);
    expect(game.view(c).voted).toEqual([a]);
    expect(game.view(c).myVote).toBeNull();
    expect(game.view(a).myVote).toBe(b);
    expect(game.view(c).votes).toBeNull();
  });

  it("reveals the round once it is over", () => {
    const game = table(5, { mode: "close" }, 25);
    game.toVote();
    game.catchImposter();
    const accused = game.state.accused ?? "";
    game.act(accused, { type: "guess", round: 1, word: game.state.secret });
    const reveal = game.view(at(game.flock(), 0)).reveal;
    expect(reveal).toMatchObject({
      imposters: { [accused]: "spy" },
      secret: game.state.secret,
      spyWord: game.state.spyWord,
      guess: game.state.secret,
      outcome: "stolen",
    });
  });
});

describe("Odd Wool settings", () => {
  const registered = registerGame(oddWool);

  it("accepts settings saved with the previous eight categories", () => {
    const config = {
      ...defaultConfig(),
      categories: [
        "bollywood",
        "cricket",
        "street_food",
        "desi_life",
        "travel",
        "tech",
        "office",
        "shaadi",
      ],
    };
    expect(registered.parseConfig(config)).toEqual({ ok: true, value: config });
  });

  it("rejects bad settings with a readable reason", () => {
    const base = defaultConfig();
    expect(registered.parseConfig({ ...base, categories: [] })).toEqual({
      ok: false,
      reason: "Pick at least one category",
    });
    expect(registered.parseConfig({ ...base, rounds: 11 })).toEqual({
      ok: false,
      reason: "Play at most 10 rounds",
    });
    expect(registered.parseConfig({ ...base, clueSeconds: 25 })).toEqual({
      ok: false,
      reason: "Pick a clue timer",
    });
    expect(registered.parseConfig({ ...base, custom: "x".repeat(4001) })).toEqual({
      ok: false,
      reason: "Keep custom words under 4000 characters",
    });
    expect(registered.parseConfig(base)).toEqual({ ok: true, value: base });
  });

  it("keeps the custom words with the host", () => {
    const config = { ...defaultConfig(), pack: "custom", custom: CUSTOM };
    expect(registered.publicConfig(config, 5)).toEqual({
      ...config,
      custom: "",
      customSummary: { words: 20, pairs: 2 },
    });
  });

  it("rejects malformed actions before the engine sees them", () => {
    const game = table(3);
    const ctx = { nowMs: game.now, rng: seededRng(1) };
    const id = at(game.ids(), 0);
    for (const action of [
      { type: "peeked" },
      { type: "vote", round: 1, stage: "vote", target: "not-a-uuid" },
      { type: "peeked", round: 1, extra: true },
      { type: "dance", round: 1 },
    ]) {
      expect(registered.apply(game.state, id, action, ctx)).toEqual({
        ok: false,
        reason: INVALID_ACTION,
      });
    }
  });

  it("parses pasted inside jokes into words and close pairs", () => {
    expect(
      parseCustomPack(
        [
          "  Chai   /  Filter Coffee ",
          "chai / FILTER COFFEE",
          "Momos, momos , , Jalebi",
          "Way too long for a single word in this game, Ok",
          "A / B / C",
          "Same / same",
        ].join("\n"),
      ),
    ).toEqual({
      words: ["Chai", "Filter Coffee", "Momos", "Jalebi", "Ok", "A", "B", "C", "Same"],
      pairs: [["Chai", "Filter Coffee"]],
    });
    const many = Array.from({ length: 300 }, (_, index) => `w${index}`).join(",");
    expect(parseCustomPack(many).words).toHaveLength(200);
  });

  it.each(MODES)("plays %s mode from a custom pack", (mode) => {
    const game = table(4, { mode, pack: "custom", custom: CUSTOM }, 26);
    const words = parseCustomPack(CUSTOM).words;
    expect(game.state.topic).toBe("Inside jokes");
    expect(words).toContain(game.state.secret);
    for (const option of game.state.options) expect(words).toContain(option);
    if (mode === "close") {
      const dealt = [game.state.secret, game.state.spyWord ?? ""].sort();
      expect([
        ["Chai", "Filter Coffee"],
        ["Maggi", "Pasta"],
      ]).toContainEqual(dealt);
      expect(game.state.options).not.toContain(game.state.spyWord);
    }
  });
});
