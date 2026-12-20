import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 16_384;
export const MAX_SEATS = 12;

/** Close codes the client acts on; 4001, 4003, 4004 and 4006 stop automatic reconnects. */
export const CloseCode = {
  replaced: 4001,
  kicked: 4003,
  roomGone: 4004,
  heartbeat: 4005,
  left: 4006,
} as const;

export const roomAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const RoomCode = z.string().regex(/^[A-HJKMNP-Z]{4}$/);
export const GameId = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
// Control and format characters can blank or reverse a name; ZWNJ/ZWJ and emoji tag characters stay.
const hiddenCharacter = /[[\p{Cc}\p{Cf}]--[\u200C-\u200D\u{E0020}-\u{E007F}]]/v;
// Hangul fillers are letters and the braille blank a symbol, yet both render as nothing.
const visibleCharacter = /[[\p{L}\p{N}\p{P}\p{S}]--[\p{Default_Ignorable_Code_Point}\u2800]]/v;
export const Nickname = z
  .string()
  .normalize("NFC")
  .trim()
  .min(1)
  .max(24)
  .refine((name) => !hiddenCharacter.test(name), "Use letters, numbers or emoji")
  .refine((name) => visibleCharacter.test(name), "Use letters, numbers or emoji");
export const PlayerProfile = z.strictObject({
  nickname: Nickname,
  avatarSeed: z.string().min(1).max(48),
});
export const RoomSession = PlayerProfile.extend({
  playerId: z.uuid(),
  sessionToken: z.uuid(),
});

export const JsonValue = z.json();

/**
 * Identifies one page load and its socket attempts, so a late claim from a socket the same
 * page already abandoned cannot steal the seat back from its newer socket.
 */
export const TabAttempt = z.strictObject({
  id: z.uuid(),
  attempt: z.int().min(1),
});

/** The room's running count of started games; host commands name the game they target. */
export const GameSeq = z.int().min(1);
/** A game's public phase label; a skip only applies while that phase is still current. */
export const PhaseKey = z.string().min(1).max(64);

export const HostCommand = z.discriminatedUnion("command", [
  z.strictObject({ command: z.literal("KICK_PLAYER"), playerId: z.uuid() }),
  z.strictObject({ command: z.literal("TRANSFER_HOST"), playerId: z.uuid() }),
  z.strictObject({ command: z.literal("FORCE_NEXT_PHASE"), seq: GameSeq, phase: PhaseKey }),
  z.strictObject({ command: z.literal("RESET_TO_LOBBY"), seq: GameSeq }),
  z.strictObject({ command: z.literal("PLAY_AGAIN"), seq: GameSeq }),
  z.strictObject({ command: z.literal("SWITCH_GAME"), seq: GameSeq, gameId: GameId }),
]);

export const RoomClientMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("JOIN_ROOM"), session: RoomSession, tab: TabAttempt }),
  z.strictObject({
    type: z.literal("RECLAIM_SEAT"),
    playerId: z.uuid(),
    sessionToken: z.uuid(),
    tab: TabAttempt,
  }),
  z.strictObject({ type: z.literal("PING"), sentAt: z.number() }),
  z.strictObject({ type: z.literal("SYNC_REQUEST") }),
  z.strictObject({ type: z.literal("SET_READY"), ready: z.boolean() }),
  z.strictObject({ type: z.literal("UPDATE_PROFILE"), profile: PlayerProfile }),
  z.strictObject({ type: z.literal("SELECT_GAME"), gameId: GameId }),
  z.strictObject({ type: z.literal("UPDATE_CONFIG"), config: JsonValue }),
  z.strictObject({ type: z.literal("START_GAME") }),
  z.strictObject({ type: z.literal("GAME_ACTION"), seq: GameSeq, action: JsonValue }),
  z.strictObject({ type: z.literal("HOST_COMMAND"), action: HostCommand }),
  z.strictObject({ type: z.literal("LEAVE_ROOM") }),
]);

// Server-to-client schemas strip unknown keys so an older cached client survives additive deploys.
export const PublicPlayer = z.object({
  playerId: z.uuid(),
  nickname: z.string(),
  avatarSeed: z.string(),
  ready: z.boolean(),
  connected: z.boolean(),
  inGame: z.boolean(),
});
export const NoticeKind = z.enum([
  "kicked",
  "left",
  "host_moved",
  "host_transferred",
  "game_reset",
  "game_switched",
  "game_restarted",
  "game_ended_player_left",
]);
export const RoomNotice = z.object({
  seq: z.number().int(),
  kind: NoticeKind,
  name: z.string().nullable(),
  at: z.number(),
});
export const SnapshotGame = z.object({
  id: GameId,
  seq: z.number().int(),
  /** Public phase label to send back with FORCE_NEXT_PHASE. */
  phase: z.string(),
  players: z.array(z.uuid()),
  over: z.boolean(),
  startedAt: z.number(),
  /** The module's per-player projection; `null` for spectators who joined mid-game. */
  view: z.unknown(),
});
export const RoomSnapshot = z.object({
  type: z.literal("STATE_SNAPSHOT"),
  code: RoomCode,
  revision: z.number().int(),
  selfId: z.uuid(),
  hostId: z.uuid().nullable(),
  players: z.array(PublicPlayer),
  selectedGameId: GameId.nullable(),
  /** Full config for the host in the lobby; the module's public config otherwise. */
  config: z.unknown(),
  game: SnapshotGame.nullable(),
  notice: RoomNotice.nullable(),
  serverTime: z.number(),
});
export const ErrorReason = z.enum([
  "invalid_message",
  "room_not_found",
  "room_full",
  "invalid_session",
  "seat_not_found",
  "not_joined",
  "not_host",
  "invalid_target",
  "unknown_game",
  "no_game",
  "out_of_phase",
  "not_in_game",
  "bad_player_count",
  "invalid_config",
  "action_rejected",
]);
export const RoomServerMessage = z.discriminatedUnion("type", [
  RoomSnapshot,
  z.object({ type: z.literal("PONG"), sentAt: z.number(), serverTime: z.number() }),
  z.object({ type: z.literal("ERROR"), reason: ErrorReason, detail: z.string().optional() }),
]);

export type RoomCode = z.infer<typeof RoomCode>;
export type PlayerProfile = z.infer<typeof PlayerProfile>;
export type RoomSession = z.infer<typeof RoomSession>;
export type TabAttempt = z.infer<typeof TabAttempt>;
export type HostCommand = z.infer<typeof HostCommand>;
export type RoomClientMessage = z.infer<typeof RoomClientMessage>;
export type JsonValue = z.infer<typeof JsonValue>;
export type PublicPlayer = z.infer<typeof PublicPlayer>;
export type NoticeKind = z.infer<typeof NoticeKind>;
export type RoomNotice = z.infer<typeof RoomNotice>;
export type SnapshotGame = z.infer<typeof SnapshotGame>;
export type RoomSnapshot = z.infer<typeof RoomSnapshot>;
export type ErrorReason = z.infer<typeof ErrorReason>;
export type RoomServerMessage = z.infer<typeof RoomServerMessage>;
