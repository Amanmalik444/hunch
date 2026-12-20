import { useState } from "react";
import type { GameSettingsProps } from "../catalog.ts";
import {
  CLUE_SECONDS,
  IMPOSTER_SETUPS,
  MODE_INFO,
  MODES,
  PACKS,
  VOTE_SECONDS,
  configError,
  configSchema,
  parseCustomPack,
  publicConfigSchema,
} from "@mwp/odd-wool/protocol";
import { CATEGORY_IDS, CATEGORY_LABELS } from "@mwp/odd-wool/meta";
import type { OddWoolConfig } from "@mwp/odd-wool/protocol";

const field = "min-h-touch w-full rounded-xl border border-muted bg-felt px-3 text-base text-text";
const chip = "min-h-touch rounded-xl border px-3 text-sm font-semibold";

export function OddWoolSettings({ config, isHost, playerCount, update }: GameSettingsProps) {
  const [customDraft, setCustomDraft] = useState<{ base: string; value: string } | null>(null);
  const parsed = publicConfigSchema.safeParse(config);
  if (!parsed.success) {
    return <p role="alert">Settings need an update. Close this panel and reopen it.</p>;
  }
  const current = parsed.data;
  const custom = customDraft?.base === current.custom ? customDraft.value : current.custom;
  const editable = isHost;
  const pack = parseCustomPack(custom);
  const summary = current.customSummary ?? { words: pack.words.length, pairs: pack.pairs.length };
  const validationConfig = isHost ? { ...current, custom } : null;
  const invalid = validationConfig ? configError(playerCount, validationConfig) : null;
  const disabled = !editable;

  function change<K extends keyof OddWoolConfig>(key: K, value: OddWoolConfig[K]) {
    update({ ...configSchema.parse(current), [key]: value });
  }

  return (
    <section className="grid gap-4" aria-label="Odd Wool settings">
      <label className="grid gap-1 text-sm font-semibold">
        Mode
        <select
          className={field}
          value={current.mode}
          disabled={disabled}
          onChange={(event) => {
            const mode = MODES.find((option) => option === event.currentTarget.value);
            if (mode) change("mode", mode);
          }}
        >
          {MODES.map((mode) => (
            <option key={mode} value={mode}>
              {MODE_INFO[mode].name}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1 text-sm font-semibold">
        Black Sheep setup
        <select
          className={field}
          value={current.imposters}
          disabled={disabled}
          onChange={(event) => {
            const setup = IMPOSTER_SETUPS.find((option) => option === event.currentTarget.value);
            if (setup) change("imposters", setup);
          }}
        >
          <option value="one">1 Black Sheep</option>
          <option value="two">2 Black Sheep (7+ players)</option>
          <option value="spy_and_blind">Spy + Blank Card (Close Words only)</option>
        </select>
      </label>

      <label className="grid gap-1 text-sm font-semibold">
        Word pack
        <select
          className={field}
          value={current.pack}
          disabled={disabled}
          onChange={(event) => {
            const pack = PACKS.find((option) => option === event.currentTarget.value);
            if (pack) change("pack", pack);
          }}
        >
          <option value="builtin">Built-in packs</option>
          <option value="custom">Our inside jokes</option>
        </select>
      </label>

      {current.pack === "builtin" ? (
        <fieldset className="grid gap-2" disabled={disabled}>
          <legend className="mb-2 text-sm font-semibold">Categories</legend>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORY_IDS.map((category) => {
              const selected = current.categories.includes(category);
              return (
                <button
                  key={category}
                  type="button"
                  className={`${chip} min-w-0 whitespace-normal text-center leading-tight ${
                    selected ? "border-wool-gold bg-panel" : "border-muted bg-felt"
                  }`}
                  aria-pressed={selected}
                  onClick={() => {
                    if (selected && current.categories.length === 1) return;
                    change(
                      "categories",
                      selected
                        ? current.categories.filter((id) => id !== category)
                        : [...current.categories, category],
                    );
                  }}
                >
                  {CATEGORY_LABELS[category]}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <div className="grid gap-2">
          <label htmlFor="odd-wool-custom-pack" className="text-sm font-semibold">
            Paste words, one line per pair or comma-separated list
          </label>
          <textarea
            id="odd-wool-custom-pack"
            className="min-h-32 w-full resize-y rounded-xl border border-muted bg-felt p-3 text-base"
            maxLength={4000}
            value={custom}
            readOnly={disabled}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setCustomDraft({ base: current.custom, value });
              update({ ...configSchema.parse(current), custom: value });
            }}
            placeholder={"Chai / Coffee\nAuto / Metro\nMomos, Golgappe, Chaat"}
          />
          <p className="text-xs text-muted" aria-live="polite">
            {summary.words} words · {summary.pairs} close pairs · {custom.length}/4000
          </p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <label className="grid gap-1 text-sm font-semibold">
          Rounds
          <select
            className={field}
            value={current.rounds}
            disabled={disabled}
            onChange={(event) => {
              change("rounds", Number(event.currentTarget.value));
            }}
          >
            {Array.from({ length: 10 }, (_, index) => index + 1).map((round) => (
              <option key={round} value={round}>
                {round}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Clue sec
          <select
            className={field}
            value={current.clueSeconds}
            disabled={disabled}
            onChange={(event) => {
              const seconds = CLUE_SECONDS.find(
                (option) => option === Number(event.currentTarget.value),
              );
              if (seconds !== undefined) change("clueSeconds", seconds);
            }}
          >
            {CLUE_SECONDS.map((seconds) => (
              <option key={seconds} value={seconds}>
                {seconds}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Vote min
          <select
            className={field}
            value={current.voteSeconds}
            disabled={disabled}
            onChange={(event) => {
              const seconds = VOTE_SECONDS.find(
                (option) => option === Number(event.currentTarget.value),
              );
              if (seconds !== undefined) change("voteSeconds", seconds);
            }}
          >
            {VOTE_SECONDS.map((seconds) => (
              <option key={seconds} value={seconds}>
                {Math.floor(seconds / 60) > 0
                  ? `${Math.floor(seconds / 60)}m${seconds % 60 ? ` ${seconds % 60}s` : ""}`
                  : `${seconds}s`}
              </option>
            ))}
          </select>
        </label>
      </div>

      {invalid && (
        <p role="alert" className="text-sm text-alert-coral">
          {invalid}
        </p>
      )}
      {!editable && current.pack === "custom" && (
        <p className="text-sm text-muted">
          The host’s custom pack has {summary.words} words and {summary.pairs} close pairs.
        </p>
      )}
    </section>
  );
}
