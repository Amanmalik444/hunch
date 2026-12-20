import type { PlayerProfile } from "@mwp/core";
import { AvatarChooser, AvatarImage } from "@mwp/ui";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { SeatArt } from "./SeatArt.tsx";

export function ProfileFields({
  profile,
  onChange,
  avatarConfirmed = true,
  onAvatarConfirmed,
  compact = false,
}: {
  profile: PlayerProfile;
  onChange: (profile: PlayerProfile) => void;
  avatarConfirmed?: boolean;
  onAvatarConfirmed?: () => void;
  compact?: boolean;
}) {
  const id = useId();
  const [choosing, setChoosing] = useState(false);
  if (compact) {
    return (
      <>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="relative grid size-16 shrink-0 place-items-center rounded-full border-[3px] border-wool-gold bg-panel shadow-[0_6px_20px_rgb(0_0_0/0.45)] transition-transform active:scale-95"
            aria-label="Change avatar"
            aria-haspopup="dialog"
            onClick={() => {
              setChoosing(true);
            }}
          >
            <AvatarImage
              avatarSeed={profile.avatarSeed}
              size={64}
              className="size-full rounded-full"
            />
            <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border-2 border-panel bg-ivory text-ink">
              <PencilSimpleIcon size={12} weight="bold" aria-hidden="true" />
            </span>
          </button>
          <label htmlFor={id} className="sr-only">
            Your name
          </label>
          <input
            id={id}
            className="min-h-touch min-w-0 flex-1 rounded-xl border-2 border-wool-gold/60 bg-felt px-3 text-center text-lg font-bold placeholder:font-normal placeholder:text-muted focus:border-wool-gold focus:outline-none"
            maxLength={24}
            autoComplete="nickname"
            enterKeyHint="done"
            placeholder="Your name"
            value={profile.nickname}
            onChange={(event) => {
              onChange({ ...profile, nickname: event.currentTarget.value });
            }}
          />
        </div>
        <AvatarChooser
          open={choosing}
          value={profile.avatarSeed}
          onChange={(avatarSeed) => {
            onChange({ ...profile, avatarSeed });
            onAvatarConfirmed?.();
          }}
          onClose={() => {
            setChoosing(false);
          }}
        />
      </>
    );
  }

  return (
    <div className="grid justify-items-center gap-2">
      <div className="relative h-[136px] w-full max-w-80">
        <SeatArt />
        <button
          type="button"
          className="absolute bottom-3 left-1/2 size-20 -translate-x-1/2 rounded-full border-[3px] border-wool-gold bg-panel shadow-[0_6px_20px_rgb(0_0_0/0.45)] transition-transform active:scale-95"
          aria-label={avatarConfirmed ? "Change avatar" : "Choose avatar"}
          aria-haspopup="dialog"
          onClick={() => {
            setChoosing(true);
          }}
        >
          <AvatarImage
            avatarSeed={profile.avatarSeed}
            size={80}
            className="size-full rounded-full"
          />
          <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-panel bg-ivory text-ink">
            <PencilSimpleIcon size={14} weight="bold" aria-hidden="true" />
          </span>
        </button>
      </div>
      <AvatarChooser
        open={choosing}
        value={profile.avatarSeed}
        onChange={(avatarSeed) => {
          onChange({ ...profile, avatarSeed });
          onAvatarConfirmed?.();
        }}
        onClose={() => {
          setChoosing(false);
        }}
      />
      {!avatarConfirmed && (
        <p className="text-center text-xs font-semibold text-wool-gold">
          Choose a face to continue
        </p>
      )}
      <label htmlFor={id} className="sr-only">
        Your name
      </label>
      <input
        id={id}
        className="min-h-touch w-full max-w-72 rounded-xl border-2 border-wool-gold/60 bg-felt px-3 text-center text-lg font-bold placeholder:font-normal placeholder:text-muted focus:border-wool-gold focus:outline-none"
        maxLength={24}
        autoComplete="nickname"
        enterKeyHint="done"
        placeholder="Your name"
        value={profile.nickname}
        onChange={(event) => {
          onChange({ ...profile, nickname: event.currentTarget.value });
        }}
      />
    </div>
  );
}
