import { describe, expect, it } from "vitest";
import { CONTENT, DESI_CONTENT, GLOBAL_CONTENT } from "./data/index.ts";

const LABEL = /^[\p{L}\p{N}][\p{L}\p{N} '&.-]*$/u;
const clean = (value: string) => !/_| {2}|^\s|\s$/.test(value);

describe("Hidden Mole content", () => {
  it("ships 320 stable entries split evenly across Desi and global packs", () => {
    expect(CONTENT).toHaveLength(320);
    expect(DESI_CONTENT).toHaveLength(160);
    expect(GLOBAL_CONTENT).toHaveLength(160);
  });

  it("uses unique, clean, short, clueable labels and stable IDs", () => {
    const ids = new Set<string>();
    const labels = new Set<string>();
    for (const entry of CONTENT) {
      expect(entry.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(ids.has(entry.id), `duplicate id ${entry.id}`).toBe(false);
      ids.add(entry.id);
      expect(entry.label).toMatch(LABEL);
      expect(entry.label.length, entry.label).toBeLessThanOrEqual(32);
      expect(clean(entry.label), entry.label).toBe(true);
      expect(clean(entry.category), entry.category).toBe(true);
      const label = entry.label.toLocaleLowerCase();
      expect(labels.has(label), `duplicate label ${entry.label}`).toBe(false);
      labels.add(label);
    }
  });

  it("balances all categories", () => {
    const counts = new Map<string, number>();
    for (const entry of CONTENT) {
      counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
    }
    expect(counts).toHaveLength(20);
    expect([...counts.values()].every((count) => count === 16)).toBe(true);
  });
});
