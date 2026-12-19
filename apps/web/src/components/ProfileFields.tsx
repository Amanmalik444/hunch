import type { PlayerProfile } from "@mwp/core";
import { AvatarChooser, AvatarImage } from "@mwp/ui";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";

export function ProfileFields({
  profile,
  onChange,
}: {
  profile: PlayerProfile;
  onChange: (profile: PlayerProfile) => void;
}) {
  const id = useId();
  const [choosing, setChoosing] = useState(false);
  return (
    <div className="flex items-end gap-3">
      <button
        type="button"
        className="relative size-16 shrink-0 rounded-full border-2 border-muted"
        aria-label="Change avatar"
        aria-haspopup="dialog"
        onClick={() => {
          setChoosing(true);
        }}
      >
        <AvatarImage avatarSeed={profile.avatarSeed} size={64} className="size-full rounded-full" />
        <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-ivory text-ink">
          <PencilSimpleIcon size={14} aria-hidden="true" />
        </span>
      </button>
      <AvatarChooser
        open={choosing}
        value={profile.avatarSeed}
        onChange={(avatarSeed) => {
          onChange({ ...profile, avatarSeed });
        }}
        onClose={() => {
          setChoosing(false);
        }}
      />
      <div className="grid min-w-0 flex-1 gap-1">
        <label htmlFor={id} className="text-sm text-muted">
          Your name
        </label>
        <input
          id={id}
          className="min-h-touch w-full rounded-lg border border-muted bg-felt px-3 text-base"
          maxLength={24}
          autoComplete="nickname"
          enterKeyHint="done"
          placeholder="e.g. Asha"
          value={profile.nickname}
          onChange={(event) => {
            onChange({ ...profile, nickname: event.currentTarget.value });
          }}
        />
      </div>
    </div>
  );
}
