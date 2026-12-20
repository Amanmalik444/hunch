import { DurableObject } from "cloudflare:workers";

export const CREATE_WINDOW_MS = 10 * 60_000;
export const CREATE_LIMIT = 6;
const STATE_KEY = "window";

interface RateWindow {
  readonly startedAt: number;
  readonly count: number;
}

export interface CreateDecision {
  readonly allowed: boolean;
  readonly retryAfterMs: number;
}

export class CreationLimiter extends DurableObject<Env> {
  async allow(nowMs: number): Promise<CreateDecision> {
    return this.ctx.storage.transaction(async (storage) => {
      const current = await storage.get<RateWindow>(STATE_KEY);
      const active =
        current !== undefined && nowMs - current.startedAt < CREATE_WINDOW_MS
          ? current
          : { startedAt: nowMs, count: 0 };
      if (active.count >= CREATE_LIMIT) {
        return {
          allowed: false,
          retryAfterMs: Math.max(1, CREATE_WINDOW_MS - (nowMs - active.startedAt)),
        };
      }
      await storage.put(STATE_KEY, { ...active, count: active.count + 1 });
      return { allowed: true, retryAfterMs: 0 };
    });
  }
}
