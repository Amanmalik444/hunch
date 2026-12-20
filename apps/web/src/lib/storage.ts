import { PlayerProfile } from "@mwp/core";
import { z } from "zod";
import type { SeatCredentials, SeatStore } from "../room/client.ts";

const PROFILE_KEY = "mwp:profile";
const AVATAR_CONFIRMED_KEY = "mwp:avatar-confirmed";
const SEAT_PREFIX = "mwp:seat:";
const SEAT_TTL_MS = 7 * 24 * 60 * 60_000;

const StoredSeat = z.object({
  playerId: z.uuid(),
  sessionToken: z.uuid(),
  joined: z.boolean(),
  savedAt: z.number(),
});

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Could not save to localStorage", error);
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.warn("Could not update localStorage", error);
  }
}

export function loadProfile(): PlayerProfile | null {
  const parsed = PlayerProfile.safeParse(read(PROFILE_KEY));
  return parsed.success ? parsed.data : null;
}

export function isAvatarConfirmed(): boolean {
  try {
    return localStorage.getItem(AVATAR_CONFIRMED_KEY) === "true";
  } catch {
    return false;
  }
}

export function confirmAvatar(): void {
  try {
    localStorage.setItem(AVATAR_CONFIRMED_KEY, "true");
  } catch (error) {
    console.warn("Could not save avatar confirmation", error);
  }
}

export function saveProfile(profile: PlayerProfile): void {
  write(PROFILE_KEY, profile);
}

export function recentRoomCodes(limit = 3): string[] {
  const recent: { code: string; savedAt: number }[] = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(SEAT_PREFIX)) continue;
      const parsed = StoredSeat.safeParse(read(key));
      if (!parsed.success || !parsed.data.joined) continue;
      recent.push({ code: key.slice(SEAT_PREFIX.length), savedAt: parsed.data.savedAt });
    }
  } catch (error) {
    console.warn("Could not read saved rooms", error);
  }
  return recent
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, limit)
    .map(({ code }) => code);
}

/** Per-room seat credentials, so a token from one room is useless in another. */
export const seatStore: SeatStore = {
  load(code) {
    const parsed = StoredSeat.safeParse(read(SEAT_PREFIX + code));
    if (!parsed.success) return null;
    const { playerId, sessionToken, joined } = parsed.data;
    return { playerId, sessionToken, joined };
  },
  save(code, seat: SeatCredentials) {
    write(SEAT_PREFIX + code, { ...seat, savedAt: Date.now() });
  },
  forget(code) {
    remove(SEAT_PREFIX + code);
  },
};

/** Drops seat credentials for rooms that have long expired on the server. */
export function pruneSeats(now = Date.now()): void {
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index);
      if (!key?.startsWith(SEAT_PREFIX)) continue;
      const parsed = StoredSeat.safeParse(read(key));
      if (!parsed.success || now - parsed.data.savedAt > SEAT_TTL_MS) remove(key);
    }
  } catch (error) {
    console.warn("Could not prune saved seats", error);
  }
}
