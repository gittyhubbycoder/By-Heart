import { useEffect, useMemo, useState } from "react";
import { Flame, Moon, Sun } from "lucide-react";
import { Home } from "./components/Home";
import { Study } from "./components/Study";
import { ghostBtn, labelCls } from "./components/ui";
import { applyStatusToProgress, parseCsv, parseCsvText } from "./lib/csv";
import { hash, parsePoems } from "./lib/parser";
import { emptyProgress, stats } from "./lib/srs";
import { loadState, saveState, type AppState } from "./lib/storage";

/** The anthology CSV has a "Quote,Poem" header; anything else is the old format. */
function isCsv(text: string): boolean {
  return /^\s*Quote\s*,\s*Poem\s*,/i.test(text);
}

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

const THEMES = [
  { id: "slate", label: "Slate", dot: "#737373" },
  { id: "ocean", label: "Ocean", dot: "#2563eb" },
  { id: "forest", label: "Forest", dot: "#16a34a" },
  { id: "sunset", label: "Sunset", dot: "#ea580c" },
  { id: "plum", label: "Plum", dot: "#9333ea" },
  { id: "rose", label: "Rose", dot: "#e11d48" },
];

export default function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [studying, setStudying] = useState(false);
  const { raw, selected, settings, progress, dark, theme } = state;
  const update = (patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch }));

  const parsed = useMemo(() => (isCsv(raw) ? parseCsv(raw) : parsePoems(raw)), [raw]);
  const deckIds = useMemo(
    () => parsed.poems.flatMap((p) => p.quotes.map((q) => q.id)).filter((id) => selected.includes(id)),
    [parsed, selected],
  );

  // When the source changes, keep the selection valid: if nothing matches the
  // new source, start with everything selected.
  useEffect(() => {
    const ids = parsed.poems.flatMap((p) => p.quotes.map((q) => q.id));
    if (ids.length === 0) return;
    if (!selected.some((id) => ids.includes(id))) update({ selected: ids });
    else if (selected.some((id) => !ids.includes(id))) update({ selected: selected.filter((id) => ids.includes(id)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  // Import the Status column back into progress (sync in).
  useEffect(() => {
    if (!isCsv(raw)) return;
    const rows = parseCsvText(raw);
    if (!rows.some((r) => r.status)) return;
    const quoteIds = new Map(
      rows.map((r) => [`${r.poem.toLowerCase()}|${r.quote.toLowerCase()}`, `${hash(r.poem.toLowerCase())}-${hash(r.quote.toLowerCase())}`]),
    );
    setState((s) => ({ ...s, progress: applyStatusToProgress(s.progress, rows, quoteIds) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  useEffect(() => saveState(state), [state]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95">
        <div className="mx-auto max-w-3xl px-4 pt-3">
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-2xl italic">By Heart</h1>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1" role="group" aria-label="Theme">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={t.label}
                    title={t.label}
                    aria-pressed={theme === t.id}
                    onClick={() => update({ theme: t.id })}
                    className={`size-5 rounded-full ring-1 ring-offset-1 transition ${
                      theme === t.id
                        ? "ring-neutral-950 dark:ring-neutral-50"
                        : "ring-transparent hover:ring-neutral-300 dark:hover:ring-neutral-600"
                    }`}
                    style={{ background: t.dot }}
                  />
                ))}
              </div>
              <button
                type="button"
                className={ghostBtn}
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                onClick={() => update({ dark: !dark })}
              >
                {dark ? <Sun size={14} /> : <Moon size={14} />}
              </button>
            </div>
          </div>
          <StatsBar {...stats(deckIds, progress)} />
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8">
        {studying ? (
          <Study
            poems={parsed.poems}
            selected={selected}
            settings={settings}
            progress={progress}
            onProgress={(p) => update({ progress: p })}
            onSettings={(s) => update({ settings: s })}
            onSelected={(ids) => update({ selected: ids })}
            onExit={() => setStudying(false)}
          />
        ) : (
          <Home
            raw={raw}
            parsed={parsed}
            selected={selected}
            settings={settings}
            progress={progress}
            deckSize={deckIds.length}
            hasProgress={progress.step > 0}
            onRaw={(r) => update({ raw: r })}
            onSelected={(ids) => update({ selected: ids })}
            onSettings={(s) => update({ settings: s })}
            onReset={() => update({ progress: emptyProgress() })}
            onStart={() => setStudying(true)}
          />
        )}
      </div>
    </div>
  );
}
