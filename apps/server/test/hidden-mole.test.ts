import { at } from "@mwp/core";
import { viewSchema } from "@mwp/hidden-mole/protocol";
import { evictDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createRoom, seat, session } from "./helpers.ts";

const stubFor = (code: string) => env.RoomServer.getByName(code);

async function snapshots(players: Awaited<ReturnType<typeof seat>>[]) {
  return Promise.all(
    players.map((socket) =>
      socket.next("STATE_SNAPSHOT", (snapshot) => snapshot.game?.id === "hidden-mole"),
    ),
  );
}

describe("Hidden Mole room integration", () => {
  it("starts with private projections and keeps actions strict across reconnect", async () => {
    const profiles = [
      session("Asha"),
      session("Bilal"),
      session("Chitra"),
      session("Dev"),
    ] as const;
    const code = await createRoom(at(profiles, 0));
    const players = [
      await seat(code, at(profiles, 0), true),
      ...(await Promise.all(profiles.slice(1).map((profile) => seat(code, profile)))),
    ];

    at(players, 0).send({ type: "SELECT_GAME", gameId: "hidden-mole" });
    const selected = await at(players, 0).next(
      "STATE_SNAPSHOT",
      (snapshot) => snapshot.selectedGameId === "hidden-mole",
    );
    expect(selected.selectedGameId).toBe("hidden-mole");
    at(players, 0).send({ type: "START_GAME" });

    const started = await snapshots(players);
    const views = started.map((snapshot) => {
      expect(snapshot.game?.id).toBe("hidden-mole");
      return viewSchema.parse(snapshot.game?.view);
    });
    expect(views.every((view) => view.phase === "role_peek")).toBe(true);
    const master = views.find((view) => view.me.role === "master");
    const mole = views.find((view) => view.me.role === "mole");
    const citizens = views.filter((view) => view.me.role === "citizen");
    expect(master?.me.secret).toEqual(expect.any(String));
    expect(mole?.me.secret).toBe(master?.me.secret);
    expect(citizens.map((view) => view.me.secret)).toEqual([null, null]);
    expect(master?.me.knownMoleId).toBeNull();
    for (const frame of started) {
      expect(JSON.stringify(frame)).not.toContain("sessionToken");
      const serialized = JSON.stringify(frame);
      expect(serialized).not.toContain('"masterId"');
      expect(serialized).not.toContain('"moleId"');
    }

    for (const player of players)
      player.send({ type: "GAME_ACTION", seq: 1, action: { type: "role_ready", round: 1 } });
    const questions = await Promise.all(
      players.map((player) =>
        player.next(
          "STATE_SNAPSHOT",
          (snapshot) => snapshot.game?.phase.includes(":question_phase") === true,
        ),
      ),
    );
    const questionViews = questions.map((snapshot) => viewSchema.parse(snapshot.game?.view));
    expect(questionViews.every((view) => view.phase === "question_phase")).toBe(true);

    const masterIndex = views.findIndex((view) => view.me.role === "master");
    const askerIndex = views.findIndex((_, index) => index !== masterIndex);
    at(players, masterIndex).send({
      type: "GAME_ACTION",
      seq: 1,
      action: {
        type: "answer_question",
        round: 1,
        questionSeq: 0,
        askerId: at(profiles, askerIndex).playerId,
        answer: "yes",
      },
    });
    const answered = await at(players, 0).next(
      "STATE_SNAPSHOT",
      (snapshot) => viewSchema.parse(snapshot.game?.view).questionSeq === 1,
    );
    expect(viewSchema.parse(answered.game?.view).answers.at(-1)).toMatchObject({
      askerId: at(profiles, askerIndex).playerId,
      answer: "yes",
    });

    at(players, masterIndex).send({
      type: "GAME_ACTION",
      seq: 1,
      action: {
        type: "answer_question",
        round: 1,
        questionSeq: 1,
        askerId: at(profiles, askerIndex).playerId,
        answer: "maybe",
      },
    });
    expect((await at(players, masterIndex).next("ERROR")).reason).toBe("action_rejected");

    const reconnectProfile = at(profiles, askerIndex);
    at(players, askerIndex).close();
    await evictDurableObject(stubFor(code));
    const reconnected = await seat(code, reconnectProfile, true);
    reconnected.send({ type: "SYNC_REQUEST" });
    const synced = await reconnected.next("STATE_SNAPSHOT");
    expect(viewSchema.parse(synced.game?.view).phase).toBe("question_phase");

    for (const [index, player] of players.entries()) {
      if (index !== askerIndex) player.close();
    }
    reconnected.close();
  });
});
