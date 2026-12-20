import type { GameContext, RoomPlayer } from "./game-module.ts";
import { CloseCode, MAX_SEATS } from "./protocol.ts";
import type {
  ErrorReason,
  HostCommand,
  NoticeKind,
  RoomClientMessage,
  RoomNotice,
  RoomServerMessage,
  RoomSession,
  RoomSnapshot,
  TabAttempt,
} from "./protocol.ts";
import type { Rng } from "./random.ts";
import type { GameRegistry, RegisteredGame } from "./registry.ts";

export const ROOM_VERSION = 2;
export const HOST_GRACE_MS = 45_000;
export const EMPTY_ROOM_TTL_MS = 30 * 60_000;
export const INACTIVE_ROOM_TTL_MS = 6 * 60 * 60_000;
const MAX_DEADLINE_STEPS = 16;

export interface Seat {
  playerId: string;
  sessionToken: string;
  nickname: string;
  avatarSeed: string;
  ready: boolean;
  /** Server-generated id of the socket holding this seat, or `null` while offline. */
  socketId: string | null;
  /** Page load and attempt of the latest socket to claim the seat; older attempts are stale. */
  tab: TabAttempt | null;
  joinedAt: number;
}

export interface RoomGame {
  id: string;
  version: number;
  /** This game's number in the room; host commands name it so a repeated tap cannot repeat. */
  seq: number;
  players: string[];
  state: unknown;
  startedAt: number;
}

export interface RoomState {
  v: number;
  code: string;
  createdAt: number;
  activeAt: number;
  revision: number;
  hostId: string | null;
  hostAwaySince: number | null;
  emptySince: number | null;
  seats: Seat[];
  selectedGameId: string | null;
  configs: Record<string, unknown>;
  gamesStarted: number;
  /** Private game histories; absent in rooms created before this field existed. */
  gameHistory?: Record<string, unknown>;
  game: RoomGame | null;
  notice: RoomNotice | null;
}

export type RoomInput =
  | { kind: "message"; socketId: string; message: RoomClientMessage }
  | { kind: "disconnect"; socketId: string }
  | { kind: "tick" };

export interface RoomContext {
  now: number;
  rng: Rng;
  registry: GameRegistry;
  /** Sockets that are currently open, excluding one that is closing. */
  liveSockets: ReadonlySet<string>;
}

export interface SocketClose {
  socketId: string;
  code: number;
  reason: string;
}

export interface RoomResult {
  /** `null` means the room expired and its storage should be deleted. */
  room: RoomState | null;
  /** Persist and send every seated socket a fresh snapshot. */
  changed: boolean;
  /** Send the input socket a snapshot even if nothing changed. */
  syncSelf: boolean;
  replies: RoomServerMessage[];
  closes: SocketClose[];
  /** An engine error that cost the room its game; the server logs it. */
  fault: Error | null;
}

class Rejection extends Error {
  constructor(
    readonly reason: ErrorReason,
    readonly detail?: string,
  ) {
    super(reason);
  }
}

function reject(reason: ErrorReason, detail?: string): never {
  throw new Rejection(reason, detail);
}

export function createRoom(code: string, creator: RoomSession, now: number): RoomState {
  return {
    v: ROOM_VERSION,
    code,
    createdAt: now,
    activeAt: now,
    revision: 0,
    hostId: creator.playerId,
    hostAwaySince: now,
    emptySince: now,
    seats: [
      {
        playerId: creator.playerId,
        sessionToken: creator.sessionToken,
        nickname: creator.nickname,
        avatarSeed: creator.avatarSeed,
        ready: false,
        socketId: null,
        tab: null,
        joinedAt: now,
      },
    ],
    selectedGameId: null,
    configs: {},
    gamesStarted: 0,
    gameHistory: {},
    game: null,
    notice: null,
  };
}

function cloneRoom(room: RoomState): RoomState {
  return {
    ...room,
    seats: room.seats.map((seat) => ({ ...seat })),
    configs: { ...room.configs },
    gameHistory: { ...room.gameHistory },
    game: room.game && { ...room.game, players: [...room.game.players] },
  };
}

class RoomReducer {
  readonly replies: RoomServerMessage[] = [];
  readonly closes: SocketClose[] = [];
  syncSelf = false;

  constructor(
    readonly room: RoomState,
    readonly ctx: RoomContext,
  ) {}

  get game(): GameContext {
    return { nowMs: this.ctx.now, rng: this.ctx.rng };
  }

  seatOf(playerId: string | null): Seat | undefined {
    return this.room.seats.find((seat) => seat.playerId === playerId);
  }

  notify(kind: NoticeKind, name: string | null): void {
    this.room.notice = { seq: (this.room.notice?.seq ?? 0) + 1, kind, name, at: this.ctx.now };
  }

  module(id: string): RegisteredGame {
    return this.ctx.registry.get(id) ?? reject("unknown_game");
  }

  reconcile(): void {
    for (const seat of this.room.seats) {
      if (seat.socketId !== null && !this.ctx.liveSockets.has(seat.socketId)) seat.socketId = null;
    }
    const game = this.room.game;
    if (game && this.ctx.registry.get(game.id)?.version !== game.version) {
      this.room.game = null;
      this.notify("game_reset", null);
    }
  }

  runDeadlines(): void {
    const game = this.room.game;
    if (!game) return;
    const module = this.module(game.id);
    for (let step = 0; step < MAX_DEADLINE_STEPS && !module.isOver(game.state); step++) {
      const due = module.nextDeadline(game.state);
      if (due === null || due > this.ctx.now) return;
      game.state = module.onDeadline(game.state, this.game);
    }
  }

  settle(): void {
    const room = this.room;
    const online = room.seats.filter((seat) => seat.socketId !== null);
    let host = this.seatOf(room.hostId);
    if (!host) {
      host = online[0] ?? room.seats[0];
      room.hostId = host?.playerId ?? null;
      room.hostAwaySince = null;
    }
    if (!host || host.socketId !== null) {
      room.hostAwaySince = null;
    } else {
      room.hostAwaySince ??= this.ctx.now;
      const next = online[0];
      if (next && this.ctx.now - room.hostAwaySince >= HOST_GRACE_MS) {
        room.hostId = next.playerId;
        room.hostAwaySince = null;
        this.notify("host_moved", next.nickname);
      }
    }
    room.emptySince = online.length > 0 ? null : (room.emptySince ?? this.ctx.now);
  }

  bind(seat: Seat, socketId: string, tab: TabAttempt): void {
    if (seat.socketId !== socketId && seat.tab?.id === tab.id && tab.attempt < seat.tab.attempt) {
      // A late claim from a socket this page already replaced must not take the seat back.
      this.closes.push({ socketId, code: CloseCode.replaced, reason: "stale" });
      return;
    }
    if (seat.socketId !== null && seat.socketId !== socketId) {
      this.closes.push({ socketId: seat.socketId, code: CloseCode.replaced, reason: "replaced" });
    }
    seat.socketId = socketId;
    seat.tab = tab;
    this.syncSelf = true;
  }

  /** The game a host command names, or `null` when it ended or was replaced (a repeated tap). */
  current(seq: number): RoomGame | null {
    const game = this.room.game;
    if (game?.seq === seq) return game;
    this.syncSelf = true;
    return null;
  }

  uniqueNickname(wanted: string, playerId: string): string {
    const taken = new Set(
      this.room.seats
        .filter((seat) => seat.playerId !== playerId)
        .map((seat) => seat.nickname.toLocaleLowerCase()),
    );
    if (!taken.has(wanted.toLocaleLowerCase())) return wanted;
    for (let suffix = 2; ; suffix++) {
      const candidate = `${wanted.slice(0, 21)} ${suffix}`;
      if (!taken.has(candidate.toLocaleLowerCase())) return candidate;
    }
  }

  message(socketId: string, message: RoomClientMessage): void {
    const seat = this.room.seats.find((candidate) => candidate.socketId === socketId);
    switch (message.type) {
      case "PING":
        this.replies.push({ type: "PONG", sentAt: message.sentAt, serverTime: this.ctx.now });
        return;
      case "JOIN_ROOM":
        this.join(socketId, seat, message.session, message.tab);
        return;
      case "RECLAIM_SEAT": {
        const target = this.seatOf(message.playerId) ?? reject("seat_not_found");
        if (target.sessionToken !== message.sessionToken) reject("invalid_session");
        if (seat && seat !== target) reject("invalid_session");
        this.bind(target, socketId, message.tab);
        return;
      }
    }
    if (!seat) reject("not_joined");
    switch (message.type) {
      case "SYNC_REQUEST":
        this.syncSelf = true;
        return;
      case "SET_READY":
        if (this.room.game) reject("out_of_phase");
        seat.ready = message.ready;
        return;
      case "UPDATE_PROFILE":
        seat.nickname = this.uniqueNickname(message.profile.nickname, seat.playerId);
        seat.avatarSeed = message.profile.avatarSeed;
        return;
      case "LEAVE_ROOM":
        this.removeSeat(seat, "left");
        return;
      case "GAME_ACTION":
        if (!this.room.game || message.seq !== this.room.game.seq) {
          this.syncSelf = true;
          return;
        }
        this.gameAction(seat, message.action);
        return;
    }
    if (this.room.hostId !== seat.playerId) {
      // A repeated transfer tap arrives after the first one already moved host.
      const action = message.type === "HOST_COMMAND" ? message.action : null;
      if (action?.command === "TRANSFER_HOST" && action.playerId === this.room.hostId) {
        this.syncSelf = true;
        return;
      }
      reject("not_host");
    }
    switch (message.type) {
      case "SELECT_GAME": {
        if (this.room.game) reject("out_of_phase");
        this.select(this.module(message.gameId).id);
        return;
      }
      case "UPDATE_CONFIG": {
        if (this.room.game) reject("out_of_phase");
        const module = this.module(this.room.selectedGameId ?? reject("no_game"));
        const parsed = module.parseConfig(message.config);
        if (!parsed.ok) reject("invalid_config", parsed.reason);
        this.room.configs[module.id] = parsed.value;
        return;
      }
      case "START_GAME":
        // A repeated tap lands after the game started.
        if (this.room.game) {
          this.syncSelf = true;
          return;
        }
        this.start(this.room.selectedGameId ?? reject("no_game"));
        return;
      case "HOST_COMMAND":
        this.hostCommand(seat, message.action);
        return;
    }
  }

  join(socketId: string, seat: Seat | undefined, session: RoomSession, tab: TabAttempt): void {
    if (seat && seat.playerId !== session.playerId) reject("invalid_session");
    const existing = this.seatOf(session.playerId);
    if (existing) {
      if (existing.sessionToken !== session.sessionToken) reject("invalid_session");
      existing.nickname = this.uniqueNickname(session.nickname, existing.playerId);
      existing.avatarSeed = session.avatarSeed;
      this.bind(existing, socketId, tab);
      return;
    }
    if (this.room.seats.length >= MAX_SEATS) reject("room_full");
    const created: Seat = {
      playerId: session.playerId,
      sessionToken: session.sessionToken,
      nickname: this.uniqueNickname(session.nickname, session.playerId),
      avatarSeed: session.avatarSeed,
      ready: false,
      socketId: null,
      tab: null,
      joinedAt: this.ctx.now,
    };
    this.room.seats.push(created);
    this.bind(created, socketId, tab);
  }

  select(gameId: string): void {
    if (this.room.selectedGameId === gameId) return;
    this.room.selectedGameId = gameId;
    for (const seat of this.room.seats) seat.ready = false;
  }

  rememberGame(): void {
    const game = this.room.game;
    if (!game) return;
    const module = this.ctx.registry.get(game.id);
    if (!module || module.version !== game.version) return;
    const history = module.exportHistory(game.state);
    if (history !== undefined) {
      this.room.gameHistory = { ...this.room.gameHistory, [game.id]: history };
    }
  }

  start(gameId: string): void {
    const module = this.module(gameId);
    const count = this.room.seats.length;
    if (count < module.minPlayers || count > module.maxPlayers) {
      reject("bad_player_count", `Needs ${module.minPlayers}–${module.maxPlayers} players`);
    }
    const stored = this.room.configs[module.id];
    const problem = module.startError(count, stored);
    if (problem !== null) reject("invalid_config", problem);
    const players: RoomPlayer[] = this.room.seats.map(({ playerId, nickname, avatarSeed }) => ({
      playerId,
      nickname,
      avatarSeed,
    }));
    this.rememberGame();
    const state = module.init(players, stored, this.game, this.room.gameHistory?.[gameId]);
    this.room.gamesStarted += 1;
    this.room.game = {
      id: module.id,
      version: module.version,
      seq: this.room.gamesStarted,
      players: players.map((player) => player.playerId),
      state,
      startedAt: this.ctx.now,
    };
    for (const seat of this.room.seats) seat.ready = false;
  }

  gameAction(seat: Seat, action: unknown): void {
    const game = this.room.game ?? reject("no_game");
    if (!game.players.includes(seat.playerId)) reject("not_in_game");
    const module = this.module(game.id);
    if (module.isOver(game.state)) reject("out_of_phase");
    const result = module.apply(game.state, seat.playerId, action, this.game);
    if (!result.ok) reject("action_rejected", result.reason);
    game.state = result.state;
  }

  hostCommand(host: Seat, command: HostCommand): void {
    switch (command.command) {
      case "KICK_PLAYER": {
        if (command.playerId === host.playerId) reject("invalid_target");
        const target = this.seatOf(command.playerId);
        // Already gone, e.g. a repeated tap.
        if (!target) {
          this.syncSelf = true;
          return;
        }
        this.removeSeat(target, "kicked");
        return;
      }
      case "TRANSFER_HOST": {
        const target = this.seatOf(command.playerId);
        if (!target || target === host) reject("invalid_target");
        this.room.hostId = target.playerId;
        this.notify("host_transferred", target.nickname);
        return;
      }
      case "FORCE_NEXT_PHASE": {
        const game = this.current(command.seq);
        if (!game) return;
        const module = this.module(game.id);
        // The phase already moved on (a timer or a repeated tap), so this skip is spent.
        if (module.isOver(game.state) || module.phaseKey(game.state) !== command.phase) {
          this.syncSelf = true;
          return;
        }
        game.state = module.forceNextPhase(game.state, this.game);
        return;
      }
      case "RESET_TO_LOBBY":
        if (!this.current(command.seq)) return;
        this.rememberGame();
        this.room.game = null;
        this.notify("game_reset", null);
        return;
      case "SWITCH_GAME": {
        const next = this.module(command.gameId);
        if (!this.current(command.seq)) return;
        this.rememberGame();
        this.room.game = null;
        this.select(next.id);
        this.notify("game_switched", null);
        return;
      }
      case "PLAY_AGAIN": {
        const game = this.current(command.seq);
        if (!game) return;
        this.start(game.id);
        this.notify("game_restarted", null);
        return;
      }
    }
  }

  removeSeat(seat: Seat, kind: "kicked" | "left"): void {
    const room = this.room;
    room.seats = room.seats.filter((candidate) => candidate !== seat);
    if (seat.socketId !== null) {
      this.closes.push({
        socketId: seat.socketId,
        code: kind === "kicked" ? CloseCode.kicked : CloseCode.left,
        reason: kind,
      });
    }
    let notice: NoticeKind = kind;
    const game = room.game;
    if (game?.players.includes(seat.playerId)) {
      const module = this.module(game.id);
      const state = module.isOver(game.state)
        ? game.state
        : module.removePlayer(game.state, seat.playerId, this.game);
      if (state === null) {
        this.rememberGame();
        room.game = null;
        notice = "game_ended_player_left";
      } else {
        game.state = state;
        game.players = game.players.filter((playerId) => playerId !== seat.playerId);
      }
    }
    if (room.hostId === seat.playerId) {
      room.hostId = null;
      room.hostAwaySince = null;
    }
    this.notify(notice, seat.nickname);
  }
}

function step(room: RoomState, input: RoomInput, ctx: RoomContext, dropGame: boolean) {
  const reducer = new RoomReducer(cloneRoom(room), ctx);
  if (dropGame) {
    reducer.room.game = null;
    reducer.notify("game_reset", null);
  }
  reducer.reconcile();
  reducer.runDeadlines();
  try {
    if (input.kind === "message") reducer.message(input.socketId, input.message);
  } catch (error) {
    if (!(error instanceof Rejection)) throw error;
    const reply: RoomServerMessage = { type: "ERROR", reason: error.reason };
    if (error.detail !== undefined) reply.detail = error.detail;
    reducer.replies.push(reply);
  }
  reducer.settle();
  return reducer;
}

export function reduceRoom(room: RoomState, input: RoomInput, ctx: RoomContext): RoomResult {
  if (isExpired(room, ctx.now)) {
    return {
      replies: [],
      closes: [],
      syncSelf: false,
      fault: null,
      room: null,
      changed: true,
    };
  }
  const before = JSON.stringify(room);
  let reducer: RoomReducer;
  let fault: Error | null = null;
  try {
    reducer = step(room, input, ctx, false);
  } catch (error) {
    if (room.game === null) throw error;
    // A throwing engine must not brick the room: drop its game and handle the input without it.
    fault = new Error(`Game ${room.game.id} failed`, { cause: error });
    reducer = step(room, input, ctx, true);
  }
  const draft = reducer.room;
  const result = {
    replies: reducer.replies,
    closes: reducer.closes,
    syncSelf: reducer.syncSelf,
    fault,
  };
  if (isExpired(draft, ctx.now)) return { ...result, room: null, changed: true };
  const changed = JSON.stringify(draft) !== before;
  if (changed) {
    draft.revision++;
    draft.activeAt = ctx.now;
  }
  return { ...result, room: changed ? draft : room, changed };
}

function isExpired(room: RoomState, now: number): boolean {
  if (room.emptySince !== null && now - room.emptySince >= EMPTY_ROOM_TTL_MS) return true;
  return now - room.activeAt >= INACTIVE_ROOM_TTL_MS;
}

/** The next time the room needs a `tick` (host grace, game timer, or expiry). */
export function nextRoomAlarm(room: RoomState, registry: GameRegistry, now: number): number {
  const times = [room.activeAt + INACTIVE_ROOM_TTL_MS];
  if (room.emptySince !== null) times.push(room.emptySince + EMPTY_ROOM_TTL_MS);
  const canMigrate = room.seats.some(
    (seat) => seat.socketId !== null && seat.playerId !== room.hostId,
  );
  if (room.hostAwaySince !== null && canMigrate) times.push(room.hostAwaySince + HOST_GRACE_MS);
  const game = room.game;
  const module = game && registry.get(game.id);
  if (game && module) {
    // A throwing engine wakes the room at once so the reducer can drop the game.
    const due = guard(
      () => (module.isOver(game.state) ? null : module.nextDeadline(game.state)),
      now,
    );
    if (due !== null) times.push(due);
  }
  // A floor stops a misbehaving deadline from spinning the alarm.
  return Math.max(Math.min(...times), now + 250);
}

export function projectRoom(
  room: RoomState,
  playerId: string,
  registry: GameRegistry,
  now: number,
): RoomSnapshot {
  const count = room.seats.length;
  const selected = room.selectedGameId === null ? undefined : registry.get(room.selectedGameId);
  const stored = selected && room.configs[selected.id];
  const game = room.game;
  const module = game && registry.get(game.id);
  return {
    type: "STATE_SNAPSHOT",
    code: room.code,
    revision: room.revision,
    selfId: playerId,
    hostId: room.hostId,
    players: room.seats.map((seat) => ({
      playerId: seat.playerId,
      nickname: seat.nickname,
      avatarSeed: seat.avatarSeed,
      ready: seat.ready,
      connected: seat.socketId !== null,
      inGame: game?.players.includes(seat.playerId) ?? false,
    })),
    selectedGameId: selected?.id ?? null,
    // Private settings (e.g. a custom word pack) reach only the host, and only in the lobby,
    // so a mid-game host transfer cannot hand them to a player in the round.
    config: selected
      ? guard(
          () =>
            room.hostId === playerId && game === null
              ? selected.config(stored, count)
              : selected.publicConfig(stored, count),
          null,
        )
      : null,
    game:
      game && module
        ? {
            id: game.id,
            seq: game.seq,
            phase: guard(() => module.phaseKey(game.state), ""),
            players: [...game.players],
            over: guard(() => module.isOver(game.state), false),
            startedAt: game.startedAt,
            view: game.players.includes(playerId)
              ? guard(() => module.project(game.state, playerId), null)
              : null,
          }
        : null,
    notice: room.notice,
    serverTime: now,
  };
}

/** Engine bugs must not break a snapshot or the alarm; the reducer drops a throwing game. */
function guard<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}
