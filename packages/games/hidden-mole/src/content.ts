export type PackId = "desi" | "global";
export type Difficulty = "easy" | "medium";

export interface SecretEntry {
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly pack: PackId;
  readonly difficulty: Difficulty;
}
