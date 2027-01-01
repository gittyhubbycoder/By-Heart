import { useEffect, useMemo, useState } from "react";
import { Flame, Moon, Sun } from "lucide-react";
import { Home } from "./components/Home";
import { Study } from "./components/Study";
import { ghostBtn, labelCls } from "./components/ui";
import { parsePoems } from "./lib/parser";
import { emptyProgress, stats } from "./lib/srs";
import { loadState, saveState, type AppState } from "./lib/storage";

function StatsBar({ total, mastered, learning, streak }: ReturnType<typeof stats>) {
  const pct = (n: number) => `${total ? (n / total) * 100 : 0}%`;
  const items = [
    ["Total Quotes", total],
    ["Mastered", mastered],
    ["Learning", learning],
    ["Current Streak", streak],
  ] as const;
  return (
    <div>
      <dl className="grid grid-cols-4 gap-2 py-2">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className={`${labelCls} !text-[10px] !tracking-wider`}>{label}</dt>
            <dd className="flex items-center gap-1 font-mono text-lg tabular-nums">
              {value}
              {label === "Current Streak" && value > 0 && <Flame size={15} aria-hidden />}
            </dd>
          </div>
        ))}
      </dl>
      <div
        role="progressbar"
        aria-label="Quotes mastered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={mastered}
        className="flex h-1 bg-neutral-200 dark:bg-neutral-800"
      >
        <div className="bg-neutral-950 transition-all dark:bg-neutral-50" style={{ width: pct(mastered) }} />
        <div className="bg-neutral-400 transition-all dark:bg-neutral-500" style={{ width: pct(learning) }} />
      </div>
    </div>
  );
}

export default function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [studying, setStudying] = useState(false);
  const { raw, excluded, settings, progress, dark } = state;
  const update = (patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch }));

  const parsed = useMemo(() => parsePoems(raw), [raw]);
  const deckIds = useMemo(
    () => parsed.poems.filter((p) => !excluded.includes(p.id)).flatMap((p) => p.quotes.map((q) => q.id)),
    [parsed, excluded],
  );

  useEffect(() => saveState(state), [state]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-10 border-b border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95">
        <div className="mx-auto max-w-3xl px-4 pt-3">
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-2xl italic">By Heart</h1>
            <button
              type="button"
              className={ghostBtn}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => update({ dark: !dark })}
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          <StatsBar {...stats(deckIds, progress)} />
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8">
        {studying ? (
          <Study
            poems={parsed.poems}
            excluded={excluded}
            settings={settings}
            progress={progress}
            onProgress={(p) => update({ progress: p })}
            onSettings={(s) => update({ settings: s })}
            onExcluded={(ids) => update({ excluded: ids })}
            onExit={() => setStudying(false)}
          />
        ) : (
          <Home
            raw={raw}
            parsed={parsed}
            excluded={excluded}
            settings={settings}
            deckSize={deckIds.length}
            hasProgress={progress.step > 0}
            onRaw={(r) => update({ raw: r })}
            onExcluded={(ids) => update({ excluded: ids })}
            onSettings={(s) => update({ settings: s })}
            onReset={() => update({ progress: emptyProgress() })}
            onStart={() => setStudying(true)}
          />
        )}
      </div>
    </div>
  );
}
