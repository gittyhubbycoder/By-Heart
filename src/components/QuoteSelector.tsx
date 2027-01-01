import type { Poem } from "../lib/parser";
import { ghostBtn, labelCls } from "./ui";

interface Props {
  poems: Poem[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** Compact variant for the in-session options panel. */
  compact?: boolean;
}

export function QuoteSelector({ poems, selected, onChange, compact }: Props) {
  const sel = new Set(selected);
  const toggle = (id: string) =>
    onChange(sel.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const poemIds = (p: Poem) => p.quotes.map((q) => q.id);
  const poemOn = (p: Poem) => poemIds(p).every((id) => sel.has(id));
  const togglePoem = (p: Poem) => {
    const ids = poemIds(p);
    if (poemOn(p)) onChange(selected.filter((id) => !ids.includes(id)));
    else onChange([...new Set([...selected, ...ids])]);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className={labelCls}>
          Quotes to review: {selected.length}
        </span>
        <span className="flex gap-1.5">
          <button type="button" className={ghostBtn} onClick={() => onChange(poems.flatMap((p) => poemIds(p)))}>
            All
          </button>
          <button type="button" className={ghostBtn} onClick={() => onChange([])}>
            None
          </button>
        </span>
      </div>
      <ul className={`grid gap-x-4 ${compact ? "max-h-72 overflow-y-auto" : ""} sm:grid-cols-2`}>
        {poems.map((p) => (
          <li key={p.id} className="border-b border-neutral-200 py-2 dark:border-neutral-800">
            <div className="mb-1 flex items-center justify-between gap-2">
              <button
                type="button"
                className="font-serif text-lg leading-tight hover:underline"
                onClick={() => togglePoem(p)}
              >
                {p.title}
              </button>
              <span className="font-mono text-[11px] text-neutral-500">
                {poemOn(p) ? "all on" : `${poemIds(p).filter((id) => sel.has(id)).length}/${p.quotes.length}`}
              </span>
            </div>
            {p.quotes.map((q) => (
              <label key={q.id} className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  className="mt-1.5 size-4 shrink-0 accent-neutral-900 dark:accent-neutral-100"
                  checked={sel.has(q.id)}
                  onChange={() => toggle(q.id)}
                />
                <span className="min-w-0 flex-1 font-serif text-sm leading-snug text-neutral-700 dark:text-neutral-300">
                  “{q.text.length > 90 ? `${q.text.slice(0, 90)}…` : q.text}”
                </span>
              </label>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
