import { useState } from "react";
import { ArrowRight, FileText, RotateCcw, Trash2 } from "lucide-react";
import type { ParseResult } from "../lib/parser";
import { SAMPLE } from "../lib/sample";
import type { Settings } from "../lib/storage";
import { ModeSettings, PoemFilter } from "./Controls";
import { ghostBtn, labelCls, plainTyping, primaryBtn } from "./ui";

const PLACEHOLDER = `1. Poem Title (Count)
Poet Name (Dates)
* 'Quote line 1 / Quote line 2'`;

/** A button that asks for a second click before doing something destructive. */
function ConfirmButton(props: { label: string; icon: React.ReactNode; needsConfirm?: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={`${ghostBtn} ${armed ? "!border-red-600 text-red-600" : ""}`}
      onBlur={() => setArmed(false)}
      onClick={(e) => {
        if (props.needsConfirm !== false && !armed) {
          e.currentTarget.focus();
          setArmed(true);
          return;
        }
        setArmed(false);
        props.onConfirm();
      }}
    >
      {props.icon} {armed ? "Click again to confirm" : props.label}
    </button>
  );
}

interface Props {
  raw: string;
  parsed: ParseResult;
  excluded: string[];
  settings: Settings;
  deckSize: number;
  hasProgress: boolean;
  onRaw: (raw: string) => void;
  onExcluded: (ids: string[]) => void;
  onSettings: (s: Settings) => void;
  onReset: () => void;
  onStart: () => void;
}

export function Home(props: Props) {
  const { raw, parsed, deckSize } = props;

  return (
    <div className="space-y-10">
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <label htmlFor="source" className={labelCls}>
            Your poems and quotes
          </label>
          <div className="flex flex-wrap gap-1.5">
            <ConfirmButton
              label="Load Sample Data"
              icon={<FileText size={14} />}
              needsConfirm={!!raw.trim() && raw !== SAMPLE}
              onConfirm={() => props.onRaw(SAMPLE)}
            />
            {raw && <ConfirmButton label="Clear" icon={<Trash2 size={14} />} onConfirm={() => props.onRaw("")} />}
          </div>
        </div>
        <textarea
          id="source"
          rows={12}
          value={raw}
          onChange={(e) => props.onRaw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && deckSize) {
              e.preventDefault();
              props.onStart();
            }
          }}
          placeholder={PLACEHOLDER}
          className="w-full rounded-lg border border-neutral-400 bg-white p-4 font-mono text-sm leading-relaxed outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 dark:border-neutral-600 dark:bg-neutral-900 dark:focus:border-neutral-50 dark:focus:ring-neutral-50"
          {...plainTyping}
        />
        <p className="mt-1 font-mono text-[11px] text-neutral-500">Saved automatically in this browser.</p>
        {parsed.warnings.length > 0 && (
          <ul role="alert" className="mt-3 space-y-1 border-l-2 border-red-600 pl-3 font-mono text-xs text-red-700 dark:text-red-400">
            {parsed.warnings.slice(0, 8).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
            {parsed.warnings.length > 8 && <li>…and {parsed.warnings.length - 8} more.</li>}
          </ul>
        )}
      </section>

      {parsed.poems.length > 0 && (
        <>
          <PoemFilter poems={parsed.poems} excluded={props.excluded} onChange={props.onExcluded} />
          <ModeSettings settings={props.settings} onChange={props.onSettings} />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-6 dark:border-neutral-800">
            {props.hasProgress ? (
              <ConfirmButton label="Reset progress" icon={<RotateCcw size={14} />} onConfirm={props.onReset} />
            ) : (
              <span />
            )}
            <button type="button" className={primaryBtn} disabled={!deckSize} onClick={props.onStart}>
              Study {deckSize} {deckSize === 1 ? "quote" : "quotes"} <ArrowRight size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
