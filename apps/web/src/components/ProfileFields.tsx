import type { PlayerProfile } from "@mwp/core";
import { avatarUri } from "@mwp/ui";
import { ShuffleSimpleIcon } from "@phosphor-icons/react";
import { useId, useMemo } from "react";

export function ProfileFields({
  profile,
  onChange,
}: {
  profile: PlayerProfile;
  onChange: (profile: PlayerProfile) => void;
}) {
  const image = useMemo(() => avatarUri(profile.avatarSeed), [profile.avatarSeed]);
  const id = useId();
  return (
    <div className="flex items-end gap-3">
      <button
        type="button"
        className="relative size-16 shrink-0 rounded-full border-2 border-muted"
        aria-label="Shuffle avatar"
        onClick={() => {
          onChange({ ...profile, avatarSeed: crypto.randomUUID() });
        }}
      >
        <img src={image} alt="" className="size-full rounded-full" width={64} height={64} />
        <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-ivory text-ink">
          <ShuffleSimpleIcon size={14} aria-hidden="true" />
        </span>
      </button>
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
