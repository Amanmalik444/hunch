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

/** Free CC0 DiceBear collections players can pick from. */
export const avatarStyles = [
  { id: "thumbs", label: "Blobs" },
  { id: "lorelei", label: "Portraits" },
  { id: "notionists", label: "Sketches" },
  { id: "pixel-art", label: "Pixel" },
] as const;

export type AvatarStyle = (typeof avatarStyles)[number]["id"];

const pastel = ["b6e3f4", "c0aede", "d1d4f9", "ffd5dc", "ffdfbf"];

function isAvatarStyle(value: string): value is AvatarStyle {
  return avatarStyles.some((style) => style.id === value);
}

/** `avatarSeed` is `style:seed`; a seed without a known style prefix stays Thumbs. */
export function parseAvatarSeed(avatarSeed: string): { style: AvatarStyle; seed: string } {
  const split = avatarSeed.indexOf(":");
  const style = avatarSeed.slice(0, split);
  if (split > 0 && isAvatarStyle(style)) return { style, seed: avatarSeed.slice(split + 1) };
  return { style: "thumbs", seed: avatarSeed };
}

export function formatAvatarSeed(style: AvatarStyle, seed: string): string {
  return style === "thumbs" ? seed : `${style}:${seed}`;
}

type RenderAvatar = (seed: string) => string;

const renderThumbs: RenderAvatar = (seed) => createAvatar(thumbs, { seed, size: 64 }).toDataUri();

// Portrait collections are large, so they load only when someone picks or shows one.
const loaders: Record<Exclude<AvatarStyle, "thumbs">, () => Promise<RenderAvatar>> = {
  lorelei: async () => {
    const style = await import("@dicebear/lorelei");
    return (seed) => createAvatar(style, { seed, size: 64, backgroundColor: pastel }).toDataUri();
  },
  notionists: async () => {
    const style = await import("@dicebear/notionists");
    return (seed) => createAvatar(style, { seed, size: 64, backgroundColor: pastel }).toDataUri();
  },
  "pixel-art": async () => {
    const style = await import("@dicebear/pixel-art");
    return (seed) => createAvatar(style, { seed, size: 64, backgroundColor: pastel }).toDataUri();
  },
};

const renderers = new Map<AvatarStyle, RenderAvatar>([["thumbs", renderThumbs]]);
const loading = new Map<AvatarStyle, Promise<void>>();

export function loadAvatarStyle(style: AvatarStyle): Promise<void> {
  if (style === "thumbs" || renderers.has(style)) return Promise.resolve();
  let pending = loading.get(style);
  if (!pending) {
    pending = loaders[style]()
      .catch(() => renderThumbs)
      .then((render) => {
        renderers.set(style, render);
      });
    loading.set(style, pending);
  }
  return pending;
}

/** Returns `null` until the avatar's collection has loaded; see {@link loadAvatarStyle}. */
export function avatarUri(avatarSeed: string): string | null {
  const { style, seed } = parseAvatarSeed(avatarSeed);
  return renderers.get(style)?.(seed) ?? null;
}

export function useAvatarUri(avatarSeed: string): string | null {
  const { style } = parseAvatarSeed(avatarSeed);
  const [loaded, setLoaded] = useState(() => renderers.has(style));
  const ready = loaded || renderers.has(style);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadAvatarStyle(style).then(() => {
      if (live) setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [style, ready]);
  return useMemo(() => (ready ? avatarUri(avatarSeed) : null), [avatarSeed, ready]);
}

export function AvatarImage({
  avatarSeed,
  size,
  className = "",
}: {
  avatarSeed: string;
  size: number;
  className?: string;
}) {
  const uri = useAvatarUri(avatarSeed);
  if (!uri) return <span aria-hidden="true" className={`block bg-felt ${className}`} />;
  return <img src={uri} alt="" className={className} width={size} height={size} />;
}

function freshSeeds(style: AvatarStyle, count: number): string[] {
  return Array.from({ length: count }, () => formatAvatarSeed(style, crypto.randomUUID()));
}

const choiceCount = 12;

/** Bottom sheet with ready-made faces from each CC0 collection. */
export function AvatarChooser({
  open,
  value,
  onChange,
  onClose,
}: {
  open: boolean;
  value: string;
  onChange: (avatarSeed: string) => void;
  onClose: () => void;
}) {
  const current = parseAvatarSeed(value).style;
  const [style, setStyle] = useState<AvatarStyle>(current);
  const [choices, setChoices] = useState<string[]>([]);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStyle(current);
      setChoices([value, ...freshSeeds(current, choiceCount - 1)]);
    }
  }
  return (
    <HostDrawer open={open} onClose={onClose} title="Pick your look">
      <div role="radiogroup" aria-label="Avatar style" className="mt-2 grid grid-cols-4 gap-1">
        {avatarStyles.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={style === option.id}
            className={`min-h-touch rounded-lg px-1 text-sm font-semibold ${style === option.id ? "bg-ivory text-ink" : "border border-muted"}`}
            onClick={() => {
              setStyle(option.id);
              setChoices(freshSeeds(option.id, choiceCount));
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ul aria-label="Avatars" className="mt-3 grid grid-cols-4 justify-items-center gap-2">
        {choices.map((seed, index) => (
          <li key={seed}>
            <button
              type="button"
              aria-label={`Avatar ${String(index + 1)}`}
              aria-pressed={seed === value}
              className={`grid size-16 place-items-center rounded-full border-2 ${seed === value ? "border-warn" : "border-transparent"}`}
              onClick={() => {
                onChange(seed);
                onClose();
              }}
            >
              <AvatarImage avatarSeed={seed} size={56} className="size-14 rounded-full" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="mt-3 flex min-h-touch w-full items-center justify-center gap-2 rounded-lg border border-ivory font-semibold"
        onClick={() => {
          setChoices(freshSeeds(style, choiceCount));
        }}
      >
        <ShuffleSimpleIcon size={20} aria-hidden="true" />
        More faces
      </button>
    </HostDrawer>
  );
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
  return (
    <span className="grid min-w-0 justify-items-center gap-1 text-center text-xs">
      <span
        className={`relative rounded-full border-2 ${active ? "border-warn" : "border-muted"} ${connected ? "" : "opacity-50"}`}
      >
        <AvatarImage avatarSeed={avatarSeed} size={48} className="size-12 rounded-full" />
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
  onRelease,
  placement = "inline",
  soundHandled = false,
  concealed,
}: {
  children: ReactNode;
  label?: string;
  revealedLabel?: string;
  onReveal?: () => void;
  onRelease?: () => void;
  placement?: "inline" | "above";
  soundHandled?: boolean;
  concealed?: ReactNode;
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
  const above = placement === "above";
  return (
    <div className={above ? "relative grid min-w-0 flex-1" : "grid gap-2"}>
      <m.button
        type="button"
        data-sound-handled={soundHandled || undefined}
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
          if (pointer.current !== event.pointerId) return;
          hide();
          onRelease?.();
        }}
        onPointerCancel={(event) => {
          if (pointer.current === event.pointerId) hide();
        }}
        onLostPointerCapture={(event) => {
          if (pointer.current === event.pointerId) hide();
        }}
        onClick={(event) => {
          if (event.detail === 0) {
            if (revealed) {
              hide();
              onRelease?.();
            } else {
              setRevealed(true);
              onReveal?.();
            }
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
        hidden={above && !revealed}
        className={`min-h-16 place-items-center rounded-xl bg-ivory p-3 text-ink ${
          above ? "absolute inset-x-0 bottom-full z-10 mb-2 shadow-xl" : "grid"
        }`}
        inert={!revealed}
        animate={revealed ? { y: -6, scale: 1.02 } : { y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 26 }}
      >
        {revealed ? children : (concealed ?? <span aria-hidden="true">◆</span>)}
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
