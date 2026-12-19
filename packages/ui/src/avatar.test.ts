import { describe, expect, it } from "vitest";
import {
  avatarStyles,
  avatarUri,
  formatAvatarSeed,
  loadAvatarStyle,
  parseAvatarSeed,
} from "./table.tsx";

describe("avatar seeds", () => {
  it("keeps seeds without a known style prefix as Thumbs", () => {
    expect(parseAvatarSeed("asha")).toEqual({ style: "thumbs", seed: "asha" });
    expect(parseAvatarSeed("chai:time")).toEqual({ style: "thumbs", seed: "chai:time" });
    expect(avatarUri("asha")).toBe(avatarUri(formatAvatarSeed("thumbs", "asha")));
  });

  it("renders portrait styles only after they load", async () => {
    const avatarSeed = formatAvatarSeed("lorelei", "asha");
    expect(avatarUri(avatarSeed)).toBeNull();
    await loadAvatarStyle("lorelei");
    expect(avatarUri(avatarSeed)).toMatch(/^data:image\/svg\+xml/);
  });

  it("round-trips every style within the profile length limit", async () => {
    await Promise.all(avatarStyles.map(({ id }) => loadAvatarStyle(id)));
    const seed = crypto.randomUUID();
    const uris = avatarStyles.map(({ id }) => {
      const avatarSeed = formatAvatarSeed(id, seed);
      expect(parseAvatarSeed(avatarSeed)).toEqual({ style: id, seed });
      // PlayerProfile.avatarSeed allows at most 48 characters.
      expect(avatarSeed.length).toBeLessThanOrEqual(48);
      return avatarUri(avatarSeed);
    });
    expect(new Set(uris).size).toBe(avatarStyles.length);
  });
});
