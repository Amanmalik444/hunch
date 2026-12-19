import { z } from "zod";

export const MAX_MESSAGE_BYTES = 1024;

export const PingClientMessage = z.object({
  type: z.literal("PING"),
  sentAt: z.number(),
});
export type PingClientMessage = z.infer<typeof PingClientMessage>;

export const PingServerMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("PONG"),
    sentAt: z.number(),
    serverTime: z.number(),
  }),
  z.object({
    type: z.literal("PRESENCE"),
    connections: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("ERROR"),
    reason: z.string(),
  }),
]);
export type PingServerMessage = z.infer<typeof PingServerMessage>;
