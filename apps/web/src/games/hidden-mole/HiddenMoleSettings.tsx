import { CheckIcon } from "@phosphor-icons/react";
import { configError, configSchema, FOLLOWER_MIN_PLAYERS, PACKS } from "@mwp/hidden-mole/protocol";
import type { HiddenMoleConfig } from "@mwp/hidden-mole/protocol";
import type { GameSettingsProps } from "../catalog.ts";

const field = "min-h-touch w-full rounded-xl border border-muted bg-felt px-3 text-base text-text";

export function HiddenMoleSettings({ config, isHost, playerCount, update }: GameSettingsProps) {
  const parsed = configSchema.safeParse(config);
  if (!parsed.success) {
    return <p role="alert">Settings need an update. Close this panel and reopen it.</p>;
  }
  const current = parsed.data;
  const problem = configError(playerCount, current);
  function change<K extends keyof HiddenMoleConfig>(key: K, value: HiddenMoleConfig[K]) {
    update({ ...current, [key]: value });
  }
  return (
    <section className="grid gap-4" aria-label="Hidden Mole settings">
      <label className="grid gap-1 text-sm font-semibold">
        Secret pack
        <select
          className={field}
          value={current.pack}
          disabled={!isHost}
          onChange={(event) => {
            const pack = PACKS.find((value) => value === event.currentTarget.value);
            if (pack) change("pack", pack);
          }}
        >
          <option value="mixed">Desi + global mix</option>
          <option value="desi">Desi & JMI life</option>
          <option value="global">Everyday global</option>
        </select>
      </label>

      <button
        type="button"
        className={`flex min-h-touch items-center justify-between gap-3 rounded-xl border px-3 text-left font-semibold ${
          current.follower ? "border-mole-crimson bg-panel" : "border-muted bg-felt"
        }`}
        aria-pressed={current.follower}
        disabled={!isHost || playerCount < FOLLOWER_MIN_PLAYERS}
        onClick={() => {
          change("follower", !current.follower);
        }}
      >
        <span>
          Add Follower
          <span className="block text-xs font-normal text-muted">
            Knows the Mole, not the secret · {FOLLOWER_MIN_PLAYERS}+ players
          </span>
        </span>
        <span
          className={`grid size-6 place-items-center rounded-full border ${
            current.follower ? "border-mole-crimson bg-mole-crimson" : "border-muted"
          }`}
          aria-hidden="true"
        >
          {current.follower && <CheckIcon size={16} />}
        </span>
      </button>

      {problem && (
        <p role="alert" className="text-sm text-alert-coral">
          {problem}
        </p>
      )}
      <p className="text-xs text-muted">
        Guessing runs for five minutes. The discussion timer mirrors however long the guess took.
      </p>
    </section>
  );
}
