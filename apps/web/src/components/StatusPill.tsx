import { m } from "motion/react";

/** A non-blocking reconnect hint; the table stays usable underneath. */
export function StatusPill({ visible }: { visible: boolean }) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4.5rem))] z-10 flex justify-center"
    >
      {visible && (
        <m.span
          className="flex items-center gap-2 rounded-full bg-warn px-3 py-1 text-sm font-semibold text-ink"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-ink" />
          Reconnecting…
        </m.span>
      )}
    </div>
  );
}
