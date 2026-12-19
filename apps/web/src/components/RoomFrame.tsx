import { ListIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** Portrait room layout; the right padding leaves room for the fixed sound toggle. */
export function RoomFrame({
  code,
  onMenu,
  children,
}: {
  code: string;
  onMenu?: () => void;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex h-dvh max-w-[430px] min-w-0 flex-col gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <header className="flex shrink-0 items-center gap-2 pr-14">
        <div className="min-w-0 flex-1">
          <p className="text-xs tracking-widest text-muted uppercase">Room</p>
          <p className="font-mono text-2xl leading-none font-bold tracking-[0.25em]">{code}</p>
        </div>
        {onMenu && (
          <button
            type="button"
            aria-label="Room menu"
            className="grid size-touch place-items-center rounded-full border border-muted bg-panel"
            onClick={onMenu}
          >
            <ListIcon size={22} aria-hidden="true" />
          </button>
        )}
      </header>
      {children}
    </main>
  );
}

export const button = {
  primary:
    "min-h-touch flex-1 rounded-xl bg-ivory px-4 font-bold text-ink disabled:opacity-50 aria-disabled:opacity-50",
  secondary:
    "min-h-touch flex-1 rounded-xl border border-muted bg-panel px-4 font-semibold disabled:opacity-50",
  quiet: "min-h-touch rounded-xl px-4 font-semibold text-muted",
} as const;
