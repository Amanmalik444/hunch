import { describe, expect, it } from "vitest";
import { CONTENT } from "./data/index.ts";
import { CATEGORY_IDS } from "./meta.ts";

const WORD = /^[\p{L}\p{N}][\p{L}\p{N} '&.-]*$/u;
const key = (word: string) => word.toLowerCase();

describe("word packs", () => {
  it("cover every category with at least 300 sets in total", () => {
    let sets = 0;
    for (const id of CATEGORY_IDS) {
      const pack = CONTENT[id];
      expect(pack.grids.length, id).toBeGreaterThanOrEqual(8);
      expect(pack.pairs.length, id).toBeGreaterThanOrEqual(32);
      sets += pack.grids.length + pack.pairs.length;
    }
    expect(sets).toBeGreaterThanOrEqual(300);
  });

  it("has 16 distinct, short, clean words in every grid", () => {
    const ids = new Set<string>();
    for (const id of CATEGORY_IDS) {
      for (const grid of CONTENT[id].grids) {
        expect(grid.id, grid.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(ids.has(grid.id), `duplicate grid id ${grid.id}`).toBe(false);
        ids.add(grid.id);
        expect(grid.topic.length, grid.topic).toBeLessThanOrEqual(24);
        expect(grid.topic.trim(), grid.topic).toBe(grid.topic);
        expect(grid.words, grid.id).toHaveLength(16);
        expect(new Set(grid.words.map(key)).size, grid.id).toBe(16);
        for (const word of grid.words) {
          expect(word, grid.id).toMatch(WORD);
          expect(word.length, word).toBeLessThanOrEqual(14);
          expect(word, word).not.toMatch(/\s{2}|\s$/);
        }
      }
    }
  });

  it("has distinct, clean close-word pairs", () => {
    for (const id of CATEGORY_IDS) {
      const seen = new Set<string>();
      for (const [a, b] of CONTENT[id].pairs) {
        expect(key(a), `${a} / ${b}`).not.toBe(key(b));
        for (const word of [a, b]) {
          expect(word, word).toMatch(WORD);
          expect(word.length, word).toBeLessThanOrEqual(18);
          expect(word, word).not.toMatch(/\s{2}|\s$/);
        }
        const pair = [key(a), key(b)].sort().join("/");
        expect(seen.has(pair), `duplicate pair ${pair} in ${id}`).toBe(false);
        seen.add(pair);
      }
    }
  });
});
