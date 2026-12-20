import { CloseCode, RoomServerMessage } from "@mwp/core";
import type {
  ErrorReason,
  PlayerProfile,
  RoomClientMessage,
  RoomNotice,
  RoomSnapshot,
  TabAttempt,
} from "@mwp/core";

export const HEARTBEAT_MS = 25_000;
export const MAX_MISSED_PONGS = 3;
export const RESYNC_TIMEOUT_MS = 4_000;
export const LEAVE_TIMEOUT_MS = 4_000;
const RECONNECT_DEBOUNCE_MS = 2_000;
const CLOCK_SAMPLES = 5;

export interface SocketHandlers {
  open(): void;
  message(data: string): void;
  close(code: number): void;
}

/** The slice of PartySocket the client needs, so tests can drive it with a fake. */
export interface SocketHandle {
  isOpen(): boolean;
  send(data: string): void;
  reconnect(): void;
  close(): void;
}

export type SocketFactory = (code: string, handlers: SocketHandlers) => SocketHandle;

export interface SeatCredentials {
  playerId: string;
  sessionToken: string;
  /** Set once the server confirmed the seat, so later visits reclaim instead of joining. */
  joined: boolean;
}

export interface SeatStore {
  load(code: string): SeatCredentials | null;
  save(code: string, seat: SeatCredentials): void;
  forget(code: string): void;
}

export type ConnectionStatus = "connecting" | "online" | "reconnecting" | "ended";
export type EndReason = "replaced" | "kicked" | "room_gone" | "left";
export type SeatStatus = "needs_join" | "joining" | "seated";

export interface RoomError {
  id: number;
  reason: ErrorReason;
  detail: string | null;
}

export interface RoomClientState {
  readonly status: ConnectionStatus;
  readonly ended: EndReason | null;
  readonly leaving: boolean;
  readonly seat: SeatStatus;
  readonly snapshot: RoomSnapshot | null;
  /** Add to `Date.now()` to estimate server time. */
  readonly clockOffsetMs: number;
  readonly error: RoomError | null;
  /** The latest room notice that arrived while connected; stale ones from a fresh load are skipped. */
  readonly notice: RoomNotice | null;
}

const END_REASONS = new Map<number, EndReason>([
  [CloseCode.replaced, "replaced"],
  [CloseCode.kicked, "kicked"],
  [CloseCode.roomGone, "room_gone"],
  [CloseCode.left, "left"],
]);

/** Close codes after which reconnecting would be wrong: another tab, kicked, gone, or left. */
export function isTerminalClose(code: number): boolean {
  return END_REASONS.has(code);
}

/**
 * Framework-free room connection: seat reclaim, heartbeat, foreground resync, and the
 * server clock offset. React subscribes through `subscribe` and `getState`.
 */
export class RoomClient {
  private state: RoomClientState;
  private readonly listeners = new Set<() => void>();
  private socket: SocketHandle | null = null;
  private generation = 0;
  private seat: SeatCredentials | null;
  private profile: PlayerProfile | null = null;
  private profileDirty = false;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private watchdog: ReturnType<typeof setTimeout> | undefined;
  private leaveTimeout: ReturnType<typeof setTimeout> | undefined;
  private foregroundRestart: ReturnType<typeof setTimeout> | undefined;
  private awaitingPong = false;
  private missedPongs = 0;
  private errors = 0;
  private clock: { rtt: number; offset: number }[] = [];
  /** This page load; the server ignores seat claims from sockets older than its latest one. */
  private readonly tabId = crypto.randomUUID();
  private opens = 0;

  constructor(
    readonly code: string,
    private readonly connect: SocketFactory,
    private readonly store: SeatStore,
    private reclaimAllowed = true,
    confirmedProfile: PlayerProfile | null = null,
  ) {
    this.seat = store.load(code);
    this.profile = confirmedProfile;
    this.profileDirty = reclaimAllowed && confirmedProfile !== null && this.seat?.joined === true;
    this.state = {
      status: "connecting",
      ended: null,
      leaving: false,
      seat: this.seat?.joined && this.reclaimAllowed ? "joining" : "needs_join",
      snapshot: null,
      clockOffsetMs: 0,
      error: null,
      notice: null,
    };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getState = (): RoomClientState => this.state;

  start(): void {
    if (this.socket) return;
    const generation = ++this.generation;
    const live = () => generation === this.generation;
    this.socket = this.connect(this.code, {
      open: () => {
        if (live()) this.onOpen();
      },
      message: (data) => {
        if (live()) this.onMessage(data);
      },
      close: (code) => {
        if (live()) this.onClose(code);
      },
    });
    this.heartbeat = setInterval(() => {
      this.beat();
    }, HEARTBEAT_MS);
  }

  stop(): void {
    this.generation++;
    clearInterval(this.heartbeat);
    clearTimeout(this.watchdog);
    clearTimeout(this.leaveTimeout);
    clearTimeout(this.foregroundRestart);
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  /** Claims a new seat with this profile, or refreshes the profile on an existing one. */
  join(profile: PlayerProfile): void {
    this.reclaimAllowed = true;
    this.profile = profile;
    this.profileDirty = this.seat?.joined === true;
    this.seat ??= {
      playerId: crypto.randomUUID(),
      sessionToken: crypto.randomUUID(),
      joined: false,
    };
    // Persist before sending so a reload mid-join reuses the same credentials.
    this.store.save(this.code, this.seat);
    this.update({ seat: "joining", error: null });
    this.hello();
  }

  send(message: RoomClientMessage): boolean {
    if (!this.socket?.isOpen()) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  leave(): boolean {
    if (!this.send({ type: "LEAVE_ROOM" })) return false;
    this.update({ leaving: true });
    clearTimeout(this.leaveTimeout);
    this.leaveTimeout = setTimeout(() => {
      if (!this.state.leaving) return;
      this.update({ status: "reconnecting" });
      this.restartSocket();
    }, LEAVE_TIMEOUT_MS);
    return true;
  }

  /** Reconnects after a terminal close: takes the seat back from another tab, or rejoins after a kick. */
  retry(): void {
    if (this.state.status !== "ended" || this.state.ended === "room_gone") return;
    this.update({ status: "connecting", ended: null });
    this.socket?.reconnect();
  }

  /** Called when the page returns to the foreground or the network comes back. */
  foreground(): void {
    const socket = this.socket;
    if (!socket || this.state.status === "ended") return;
    if (!socket.isOpen()) {
      this.update({ status: "reconnecting" });
      clearTimeout(this.foregroundRestart);
      this.foregroundRestart = setTimeout(() => {
        if (this.socket && !this.socket.isOpen()) this.restartSocket();
      }, RECONNECT_DEBOUNCE_MS);
      return;
    }
    this.send({ type: "PING", sentAt: Date.now() });
    if (this.state.seat === "seated") this.send({ type: "SYNC_REQUEST" });
    // A frozen tab can keep a socket that looks open but is dead; no reply means reconnect.
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => {
      this.update({ status: "reconnecting" });
      this.socket?.reconnect();
    }, RESYNC_TIMEOUT_MS);
  }

  private update(patch: Partial<RoomClientState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private hello(): void {
    const seat = this.seat;
    if (!seat || !this.socket?.isOpen() || this.state.leaving) return;
    const tab: TabAttempt = { id: this.tabId, attempt: Math.max(this.opens, 1) };
    if (seat.joined && this.reclaimAllowed) {
      this.send({
        type: "RECLAIM_SEAT",
        playerId: seat.playerId,
        sessionToken: seat.sessionToken,
        tab,
      });
    } else if (this.profile) {
      this.send({
        type: "JOIN_ROOM",
        session: { ...this.profile, playerId: seat.playerId, sessionToken: seat.sessionToken },
        tab,
      });
    }
  }

  private onOpen(): void {
    this.opens++;
    this.awaitingPong = false;
    this.missedPongs = 0;
    this.update({ status: "online", ended: null });
    this.send({ type: "PING", sentAt: Date.now() });
    if (this.state.leaving) this.send({ type: "LEAVE_ROOM" });
    else this.hello();
  }

  private onMessage(data: string): void {
    clearTimeout(this.watchdog);
    if (data === "pong") {
      this.awaitingPong = false;
      this.missedPongs = 0;
      return;
    }
    let json: unknown;
    try {
      json = JSON.parse(data);
    } catch {
      return;
    }
    const parsed = RoomServerMessage.safeParse(json);
    if (!parsed.success) return;
    const message = parsed.data;
    switch (message.type) {
      case "STATE_SNAPSHOT":
        this.onSnapshot(message);
        return;
      case "PONG":
        this.onPong(message.sentAt, message.serverTime);
        return;
      case "ERROR": {
        const error = { id: ++this.errors, reason: message.reason, detail: message.detail ?? null };
        if (message.reason === "seat_not_found" || message.reason === "invalid_session") {
          if (this.state.leaving) {
            this.endSeat("left");
            return;
          }
          this.seat = null;
          this.store.forget(this.code);
          this.update({ seat: "needs_join", snapshot: null, error });
          return;
        }
        // A rejected JOIN (e.g. a full room) hands the join form back instead of spinning.
        if (this.state.seat === "joining" && !this.seat?.joined) {
          this.update({ seat: "needs_join", error });
          return;
        }
        this.update({ error });
        return;
      }
    }
  }

  private onSnapshot(snapshot: RoomSnapshot): void {
    const seat = this.seat;
    if (!seat || snapshot.selfId !== seat.playerId) return;
    if (!seat.joined) {
      this.seat = { ...seat, joined: true };
      this.store.save(this.code, this.seat);
    }
    if (this.profileDirty && this.profile) {
      this.profileDirty = false;
      this.send({ type: "UPDATE_PROFILE", profile: this.profile });
    }
    const previous = this.state.snapshot;
    const notice = snapshot.notice;
    const fresh = previous !== null && notice !== null && notice.seq > (previous.notice?.seq ?? 0);
    // Errors from before the seat was confirmed belong to the join form, not the table.
    const cleared = this.state.seat === "seated" ? {} : { error: null };
    this.update({ snapshot, seat: "seated", ...cleared, ...(fresh ? { notice } : {}) });
  }

  private onPong(sentAt: number, serverTime: number): void {
    const now = Date.now();
    const rtt = now - sentAt;
    if (rtt < 0) return;
    this.clock = [...this.clock, { rtt, offset: serverTime + rtt / 2 - now }].slice(-CLOCK_SAMPLES);
    const best = this.clock.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.update({ clockOffsetMs: Math.round(best.offset) });
  }

  private onClose(code: number): void {
    clearTimeout(this.watchdog);
    this.awaitingPong = false;
    this.missedPongs = 0;
    const ended = END_REASONS.get(code);
    if (ended === "replaced") {
      this.update({ status: "ended", ended });
    } else if (ended) {
      this.endSeat(ended);
    } else if (this.state.status === "online") {
      this.update({ status: "reconnecting" });
    }
  }

  private endSeat(ended: Exclude<EndReason, "replaced">): void {
    clearTimeout(this.leaveTimeout);
    this.seat = null;
    this.store.forget(this.code);
    this.update({
      status: "ended",
      ended,
      leaving: false,
      seat: "needs_join",
      snapshot: null,
      notice: null,
    });
  }

  private restartSocket(): void {
    this.stop();
    this.start();
  }

  private beat(): void {
    const socket = this.socket;
    if (!socket?.isOpen()) return;
    if (this.awaitingPong && ++this.missedPongs >= MAX_MISSED_PONGS) {
      this.awaitingPong = false;
      this.missedPongs = 0;
      this.update({ status: "reconnecting" });
      socket.reconnect();
      return;
    }
    this.awaitingPong = true;
    socket.send("ping");
  }
}
