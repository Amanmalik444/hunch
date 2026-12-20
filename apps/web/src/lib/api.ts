import { RoomCode } from "@mwp/core";
import type { PlayerProfile } from "@mwp/core";
import { z } from "zod";
import { seatStore } from "./storage.ts";

const Created = z.object({ code: RoomCode });
const Status = z.object({
  code: RoomCode,
  hostName: z.string().nullable(),
  playerCount: z.number().int().nonnegative(),
  connectedCount: z.number().int().nonnegative(),
});
export type RoomStatus = z.infer<typeof Status>;

export class CreateRoomError extends Error {}

/** Creates a room with this player as host and stores their seat for the reclaim on connect. */
export async function createRoom(profile: PlayerProfile): Promise<string> {
  const seat = { playerId: crypto.randomUUID(), sessionToken: crypto.randomUUID() };
  let response: Response;
  try {
    response = await fetch("/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...profile, ...seat }),
    });
  } catch {
    throw new CreateRoomError("Couldn't reach the server. Check your connection.");
  }
  if (response.status === 503) throw new CreateRoomError("All room codes are busy. Try again.");
  const parsed = Created.safeParse(response.ok ? await response.json() : null);
  if (!parsed.success) throw new CreateRoomError("Couldn't create a room. Try again.");
  seatStore.save(parsed.data.code, { ...seat, joined: true });
  return parsed.data.code;
}

export async function getRoomStatus(code: string): Promise<RoomStatus | null> {
  const response = await fetch(`/api/rooms/${code}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not check room");
  const parsed = Status.safeParse(await response.json());
  if (!parsed.success) throw new Error("Invalid room status");
  return parsed.data;
}
