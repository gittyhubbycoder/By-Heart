import type { Mode, Settings } from "../lib/storage";
import { ghostBtn, labelCls } from "./ui";

const MODES: { id: Mode; label: string }[] = [
  { id: "match", label: "Poem Match" },
  { id: "cloze", label: "Fill the Blank" },
  { id: "half", label: "First / Second Half" },
  { id: "recall", label: "Rapid Recall" },
  { id: "firstword", label: "First Word" },
  { id: "letter", label: "First Letter" },
  { id: "explanation", label: "Explanation Cue" },
  { id: "runthrough", label: "Run Through" },
  { id: "mix", label: "Smart Mix" },
];

function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <div className={`${labelCls} mb-1.5`}>{props.label}</div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={props.label}>
        {props.options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={props.value === o.id}
            onClick={() => props.onChange(o.id)}
              className={`${ghostBtn} ${
                props.value === o.id
                  ? "!border-neutral-950 bg-neutral-950 text-neutral-50 dark:!border-neutral-50 dark:bg-neutral-50 dark:text-neutral-950"
                  : ""
              }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ModeSettings({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const uses = (m: Mode) => settings.mode === m || settings.mode === "mix";

  return (
    <div className="space-y-4">
      <Segmented label="Mode" value={settings.mode} options={MODES} onChange={(mode) => set({ mode })} />

      {uses("match") && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <Segmented
            label="Poem Match answers"
            value={settings.matchStyle}
            options={[
              { id: "choice", label: "Multiple choice" },
              { id: "type", label: "Type in" },
            ]}
            onChange={(matchStyle) => set({ matchStyle })}
          />
          <label className="flex items-center gap-2 py-2 font-mono text-xs">
            <input
              type="checkbox"
              className="size-4 accent-neutral-900 dark:accent-neutral-100"
              checked={settings.askPoet}
              onChange={(e) => set({ askPoet: e.target.checked })}
            />
            Also ask for the poet
          </label>
        </div>
      )}

      {uses("cloze") && (
        <label className="block max-w-sm">
          <span className={labelCls}>Blank difficulty: {settings.clozePct}% of words hidden</span>
          <input
            type="range"
            min={25}
            max={50}
            step={1}
            value={settings.clozePct}
            onChange={(e) => set({ clozePct: Number(e.target.value) })}
            className="mt-2 w-full accent-neutral-900 dark:accent-neutral-100"
          />
        </label>
      )}

      {uses("recall") && (
        <Segmented
          label="Rapid Recall asks for"
          value={settings.recallScope}
          options={[
            { id: "one", label: "One quote" },
            { id: "all", label: "All quotes of the poem" },
          ]}
          onChange={(recallScope) => set({ recallScope })}
        />
      )}

      {(uses("firstword") || uses("explanation") || uses("runthrough")) && (
        <label className="block max-w-sm">
          <span className={labelCls}>
            Cue: show {settings.cueWords} leading word{settings.cueWords === 1 ? "" : "s"}
          </span>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={settings.cueWords}
            onChange={(e) => set({ cueWords: Number(e.target.value) })}
            className="mt-2 w-full accent-neutral-900 dark:accent-neutral-100"
          />
        </label>
      )}

      {(uses("cloze") ||
        uses("half") ||
        uses("recall") ||
        uses("firstword") ||
        uses("letter") ||
        uses("explanation") ||
        uses("runthrough")) && (
        <label className="flex items-center gap-2 py-2 font-mono text-xs">
          <input
            type="checkbox"
            className="size-4 accent-neutral-900 dark:accent-neutral-100"
            checked={settings.showPoemName}
            onChange={(e) => set({ showPoemName: e.target.checked })}
          />
          Show the poem name
        </label>
      )}
    </div>
  );
}
