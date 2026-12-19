import { createAvatar } from "@dicebear/core";
import * as thumbs from "@dicebear/thumbs";
import { CheckIcon, CrownSimpleIcon, ShuffleSimpleIcon, XIcon } from "@phosphor-icons/react";
import { m } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

export interface TablePlayer {
  id: string;
  name: string;
  avatarSeed: string;
  connected: boolean;
  active?: boolean;
  submitted?: boolean;
  host?: boolean;
  /** Replaces the default "Online · Turn · Voted" line, e.g. "You · Ready". */
  status?: string;
}

export function avatarUri(seed: string): string {
  return createAvatar(thumbs, { seed, size: 64 }).toDataUri();
}

export function AvatarBadge({
  name,
  avatarSeed,
  connected,
  active,
  submitted,
  host,
  status,
}: TablePlayer) {
  const image = useMemo(() => avatarUri(avatarSeed), [avatarSeed]);
  return (
    <span className="grid min-w-0 justify-items-center gap-1 text-center text-xs">
      <span
        className={`relative rounded-full border-2 ${active ? "border-warn" : "border-muted"} ${connected ? "" : "opacity-50"}`}
      >
        <img className="size-12 rounded-full" src={image} alt="" width={48} height={48} />
        {host && (
          <CrownSimpleIcon
            className="absolute -top-1 -left-1 rounded-full bg-crown-gold p-0.5 text-ink"
            size={18}
            weight="fill"
            aria-hidden="true"
          />
        )}
        {submitted && (
          <CheckIcon
            className="absolute right-0 bottom-0 rounded-full bg-ivory text-ink"
            size={16}
          />
        )}
      </span>
      <span className="max-w-20 truncate font-semibold" title={name}>
        {host && <span className="sr-only">Host: </span>}
        {name}
      </span>
      <span className="max-w-20 truncate text-muted">
        {status ?? (
          <>
            {connected ? "Online" : "Offline"}
            {active ? " · Turn" : ""}
            {submitted ? " · Voted" : ""}
          </>
        )}
      </span>
    </span>
  );
}

export function AvatarPicker({
  seed,
  onChange,
}: {
  seed: string;
  onChange: (seed: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <AvatarBadge id="preview" name="Preview" avatarSeed={seed} connected />
      <label className="grid min-w-0 gap-1 text-sm">
        Avatar seed
        <input
          className="min-h-touch w-full max-w-44 rounded-lg border border-muted bg-felt px-2 text-base"
          maxLength={48}
          value={seed}
          onChange={(event) => {
            onChange(event.currentTarget.value);
          }}
        />
      </label>
      <button
        type="button"
        className="grid size-touch place-items-center rounded-lg bg-ivory text-ink"
        aria-label="Randomize avatar"
        onClick={() => {
          onChange(crypto.randomUUID());
        }}
      >
        <ShuffleSimpleIcon size={24} />
      </button>
    </div>
  );
}

export function AvatarRing({ players }: { players: readonly TablePlayer[] }) {
  return (
    <ul aria-label="Players" className="grid grid-cols-5 gap-x-1 gap-y-3">
      {players.map((player) => (
        <li key={player.id} className="min-w-0">
          <AvatarBadge {...player} />
        </li>
      ))}
    </ul>
  );
}

export function PressToRevealCard({
  children,
  label = "Hold to peek",
  revealedLabel = "Card revealed",
  onReveal,
}: {
  children: ReactNode;
  label?: string;
  revealedLabel?: string;
  onReveal?: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const pointer = useRef<number | null>(null);
  function hide() {
    pointer.current = null;
    setRevealed(false);
  }
  useEffect(() => {
    function hideWhenBackgrounded() {
      if (document.hidden) hide();
    }
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hideWhenBackgrounded);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hideWhenBackgrounded);
    };
  }, []);
  const cardId = useId();
  return (
    <div className="grid gap-2">
      <m.button
        type="button"
        className="min-h-touch touch-none rounded-xl border border-muted bg-panel px-4 font-semibold select-none"
        whileTap={{ scale: 0.97 }}
        transition={{ type: "spring", stiffness: 340, damping: 24 }}
        aria-controls={cardId}
        aria-expanded={revealed}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || pointer.current !== null) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pointer.current = event.pointerId;
          setRevealed(true);
          onReveal?.();
        }}
        onPointerUp={(event) => {
          if (pointer.current === event.pointerId) hide();
        }}
        onPointerCancel={(event) => {
          if (pointer.current === event.pointerId) hide();
        }}
        onLostPointerCapture={(event) => {
          if (pointer.current === event.pointerId) hide();
        }}
        onClick={(event) => {
          if (event.detail === 0) {
            if (!revealed) onReveal?.();
            setRevealed(!revealed);
          }
        }}
        onBlur={hide}
        onKeyDown={(event) => {
          if (event.key === "Escape") hide();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
        }}
      >
        {revealed ? revealedLabel : label}
      </m.button>
      <m.div
        id={cardId}
        className="grid min-h-16 place-items-center rounded-xl bg-ivory p-3 text-ink"
        inert={!revealed}
        animate={revealed ? { y: -6, scale: 1.02 } : { y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 26 }}
      >
        {revealed ? children : <span aria-hidden="true">◆</span>}
      </m.div>
    </div>
  );
}

export function PhaseBanner({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="space-y-2 rounded-xl border border-white/10 bg-panel p-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </header>
  );
}

export function BottomActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="mt-auto flex shrink-0 gap-2 pt-3 pb-[env(safe-area-inset-bottom)]">
      {children}
    </div>
  );
}

export function ToastBanner({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-muted bg-panel p-3 text-sm" role="status">
      {children}
    </div>
  );
}

export function HostDrawer({
  open,
  onClose,
  children,
  title = "Host controls",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto w-full max-w-[430px] rounded-t-2xl border border-muted bg-panel p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-text backdrop:bg-black/60"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-center justify-between">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          className="grid size-touch place-items-center"
          aria-label={`Close ${title.toLocaleLowerCase()}`}
          onClick={onClose}
        >
          <XIcon size={24} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
