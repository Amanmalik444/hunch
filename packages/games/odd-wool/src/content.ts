export interface GridTopic {
  /** Unique kebab-case id across every category. */
  readonly id: string;
  /** Shown to every player as the round's hint, at most 24 characters. */
  readonly topic: string;
  /** Exactly 16 distinct words, each at most 14 characters. */
  readonly words: readonly string[];
}

/** Two words close enough to blur together in one-word clues, each at most 18 characters. */
export type ClosePair = readonly [string, string];

export interface CategoryContent {
  readonly grids: readonly GridTopic[];
  readonly pairs: readonly ClosePair[];
}
