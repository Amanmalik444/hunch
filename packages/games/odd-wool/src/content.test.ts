import { describe, expect, it } from "vitest";
import { CONTENT } from "./data/index.ts";
import { CATEGORY_IDS, CATEGORY_LABELS } from "./meta.ts";

const WORD = /^[\p{L}\p{N}][\p{L}\p{N} '&.-]*$/u;
const key = (word: string) => word.toLowerCase();

describe("word packs", () => {
  it("includes 12 complete categories and at least 480 sets", () => {
    expect(CATEGORY_IDS).toHaveLength(12);
    let grids = 0;
    let gridWords = 0;
    let pairs = 0;
    for (const id of CATEGORY_IDS) {
      const pack = CONTENT[id];
      expect(pack.grids.length, id).toBeGreaterThanOrEqual(8);
      expect(pack.pairs.length, id).toBeGreaterThanOrEqual(32);
      grids += pack.grids.length;
      gridWords += pack.grids.reduce((count, grid) => count + grid.words.length, 0);
      pairs += pack.pairs.length;
    }
    expect(grids).toBe(96);
    expect(gridWords).toBe(1536);
    expect(pairs).toBe(408);
    expect(grids + pairs).toBeGreaterThanOrEqual(480);
  });

  it("has 16 distinct, short, clean words in every grid", () => {
    const ids = new Set<string>();
    for (const id of CATEGORY_IDS) {
      const categoryWords = new Set<string>();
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
          expect(word, word).not.toMatch(/_| {2}|^\s|\s$/);
          expect(categoryWords.has(key(word)), `${id} repeats ${word} across grids`).toBe(false);
          categoryWords.add(key(word));
        }
      }
    }
  });

  it("has distinct, clean close-word pairs", () => {
    const seenPairs = new Set<string>();
    for (const id of CATEGORY_IDS) {
      for (const [a, b] of CONTENT[id].pairs) {
        expect(key(a), `${a} / ${b}`).not.toBe(key(b));
        for (const word of [a, b]) {
          expect(word, word).toMatch(WORD);
          expect(word.length, word).toBeLessThanOrEqual(18);
          expect(word, word).not.toMatch(/_| {2}|^\s|\s$/);
        }
        const pair = [key(a), key(b)].sort().join("/");
        expect(seenPairs.has(pair), `duplicate pair ${pair} in ${id} or another category`).toBe(
          false,
        );
        seenPairs.add(pair);
      }
    }
  });

  it("keeps labels, topics, and content free of underscores and awkward spacing", () => {
    for (const id of CATEGORY_IDS) {
      const pack = CONTENT[id];
      const content = [
        CATEGORY_LABELS[id],
        ...pack.grids.flatMap((grid) => [grid.id, grid.topic, ...grid.words]),
        ...pack.pairs.flat(),
      ];
      for (const value of content) {
        expect(value, value).not.toMatch(/_| {2}|^\s|\s$/);
      }
    }
  });
});
