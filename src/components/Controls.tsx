import type { Poem } from "../lib/parser";
import type { Mode, Settings } from "../lib/storage";
import { ghostBtn, labelCls } from "./ui";

const MODES: { id: Mode; label: string }[] = [
  { id: "match", label: "Poem Match" },
  { id: "cloze", label: "Fill the Blank" },
  { id: "half", label: "First / Second Half" },
  { id: "recall", label: "Rapid Recall" },
  { id: "firstword", label: "First Word" },
  { id: "letter", label: "First Letter" },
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
                ? "!border-neutral-950 bg-neutral-950 text-white dark:!border-neutral-50 dark:bg-neutral-50 dark:text-neutral-950"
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
    </div>
  );
}

export function PoemFilter(props: { poems: Poem[]; excluded: string[]; onChange: (ids: string[]) => void }) {
  const off = new Set(props.excluded);
  const selected = props.poems.filter((p) => !off.has(p.id)).length;
  const toggle = (id: string) =>
    props.onChange(off.has(id) ? props.excluded.filter((x) => x !== id) : [...props.excluded, id]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className={labelCls}>
          Poems to study: {selected} of {props.poems.length}
        </span>
        <span className="flex gap-1.5">
          <button type="button" className={ghostBtn} onClick={() => props.onChange([])}>
            All
          </button>
          <button type="button" className={ghostBtn} onClick={() => props.onChange(props.poems.map((p) => p.id))}>
            None
          </button>
        </span>
      </div>
      <ul className="grid max-h-64 gap-x-4 overflow-y-auto sm:grid-cols-2">
        {props.poems.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-start gap-2.5 border-b border-neutral-200 py-2 dark:border-neutral-800">
              <input
                type="checkbox"
                className="mt-1.5 size-4 shrink-0 accent-neutral-900 dark:accent-neutral-100"
                checked={!off.has(p.id)}
                onChange={() => toggle(p.id)}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-lg leading-tight">{p.title}</span>
                <span className="block font-mono text-[11px] text-neutral-500">{p.poet || "Unknown poet"}</span>
              </span>
              <span className="font-mono text-xs text-neutral-500">{p.quotes.length}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
