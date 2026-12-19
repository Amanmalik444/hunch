import type { ErrorReason, RoomNotice } from "@mwp/core";

const errorText: Record<ErrorReason, string> = {
  invalid_message: "That didn't go through. Try again.",
  room_not_found: "This room has closed.",
  room_full: "This room is full.",
  invalid_session: "Your seat has expired. Join again.",
  seat_not_found: "Your seat is gone. Join again.",
  not_joined: "Join the room first.",
  not_host: "Only the host can do that.",
  invalid_target: "That player isn't here any more.",
  unknown_game: "That game isn't available.",
  no_game: "No game is running.",
  out_of_phase: "Too late, the game has moved on.",
  not_in_game: "You're watching this round.",
  bad_player_count: "Wrong number of players for this game.",
  invalid_config: "Those settings don't work.",
  action_rejected: "That move isn't allowed right now.",
};

/** Reasons whose server detail is written for players, e.g. "Needs 3–10 players". */
const detailed = new Set<ErrorReason>(["bad_player_count", "invalid_config", "action_rejected"]);

export function describeError(reason: ErrorReason, detail: string | null): string {
  return detail !== null && detailed.has(reason) ? detail : errorText[reason];
}

export function describeNotice(notice: RoomNotice, selfName: string | null): string {
  const self = notice.name !== null && notice.name === selfName;
  const name = notice.name ?? "A player";
  switch (notice.kind) {
    case "kicked":
      return `${name} was removed`;
    case "left":
      return `${name} left`;
    case "host_moved":
    case "host_transferred":
      return self ? "You're the host now" : `${name} is the host now`;
    case "game_reset":
      return "Back to the lobby";
    case "game_switched":
      return "The host switched games";
    case "game_restarted":
      return "New round!";
    case "game_ended_player_left":
      return `${name} left, so the game ended`;
  }
}
