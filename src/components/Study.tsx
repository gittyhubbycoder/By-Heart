import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, SlidersHorizontal } from "lucide-react";
import type { Poem } from "../lib/parser";
import { sameText, words } from "../lib/grading";
import { applyResults, MAX_LEVEL, pickNext, type Progress } from "../lib/srs";
import type { Settings } from "../lib/storage";
import { ModeSettings, PoemFilter } from "./Controls";
import { RetypeGate, ReviewBlock } from "./Feedback";
import { Question } from "./Questions";
import type { Card, Outcome, QuestionMode } from "./types";
import { ghostBtn, labelCls, primaryBtn } from "./ui";

const LABELS: Record<QuestionMode, string> = {
  match: "Poem Match",
  cloze: "Fill the Blank",
  half: "First / Second Half",
  recall: "Rapid Recall",
  firstword: "First Word",
  letter: "First Letter",
};

interface Props {
  poems: Poem[];
  excluded: string[];
  settings: Settings;
  progress: Progress;
  onProgress: (p: Progress) => void;
  onSettings: (s: Settings) => void;
  onExcluded: (ids: string[]) => void;
  onExit: () => void;
}

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const deckOf = (poems: Poem[], excluded: string[]) =>
  poems.filter((p) => !excluded.includes(p.id)).flatMap((p) => p.quotes.map((quote) => ({ poem: p, quote })));

let nextKey = 0;

function makeCard(
  props: Pick<Props, "poems" | "excluded" | "settings" | "progress">,
  opts: { keepId?: string; lastId?: string; lastMode?: QuestionMode },
): Card | null {
  const { poems, excluded, settings, progress } = props;
  const deck = deckOf(poems, excluded);
  const ids = deck.map((d) => d.quote.id);
  const id = opts.keepId && ids.includes(opts.keepId) ? opts.keepId : pickNext(ids, progress, opts.lastId);
  const found = deck.find((d) => d.quote.id === id);
  if (!found) return null;
  const { quote, poem } = found;

  const mode =
    settings.mode === "mix"
      ? shuffle((Object.keys(LABELS) as QuestionMode[]).filter((m) => m !== opts.lastMode))[0]
      : settings.mode;

  const total = words(quote.text).length;
  const hidden = Math.max(1, Math.round((total * settings.clozePct) / 100));
  const blanks = shuffle(Array.from({ length: total }, (_, i) => i))
    .slice(0, hidden)
    .sort((a, b) => a - b);

  // Distractors come from the whole library, never from a poem that also contains this line.
  const others = poems.filter((p) => p.id !== poem.id && !p.quotes.some((q) => sameText(q.text, quote.text)));
  const options = (correct: string, pool: string[]) =>
    shuffle([correct, ...shuffle([...new Set(pool)].filter((x) => x && x !== correct)).slice(0, 3)]);

  return {
    key: ++nextKey,
    quote,
    poem,
    mode,
    blanks,
    titleOptions: options(poem.title, others.map((p) => p.title)),
    poetOptions: options(poem.poet, others.map((p) => p.poet)),
  };
}

export function Study(props: Props) {
  const { poems, excluded, settings, progress } = props;
  const [card, setCard] = useState(() => makeCard(props, {}));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [cleared, setCleared] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  const canAdvance = !!outcome && (cleared || outcome.retypes.length === 0);

  // Apply changed options straight away, but never let them skip a pending correction.
  const signature = JSON.stringify([settings, excluded]);
  const applied = useRef(signature);
  useEffect(() => {
    if (outcome || applied.current === signature) return;
    applied.current = signature;
    setCard(makeCard(props, { keepId: card?.quote.id }));
  });

  const next = () => {
    if (!canAdvance) return;
    applied.current = signature;
    setCard(makeCard(props, { lastId: card?.quote.id, lastMode: card?.mode }));
    setOutcome(null);
    setCleared(false);
    window.scrollTo({ top: 0 });
  };

  const graded = (o: Outcome) => {
    setOutcome(o);
    props.onProgress(applyResults(progress, o.results, o.deferId));
  };

  useEffect(() => {
    if (canAdvance) nextRef.current?.focus({ preventScroll: true });
  }, [canAdvance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.defaultPrevented || e.repeat || !canAdvance) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA") return;
      e.preventDefault();
      next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const correct = outcome?.results.every((r) => r.correct);
  const state = card ? progress.cards[card.quote.id] : undefined;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button type="button" className={ghostBtn} onClick={props.onExit}>
          <ArrowLeft size={14} /> Library
        </button>
        <button type="button" className={ghostBtn} aria-expanded={showOptions} onClick={() => setShowOptions(!showOptions)}>
          <SlidersHorizontal size={14} /> Mode & poems
        </button>
      </div>

      {showOptions && (
        <div className="space-y-6 rounded-lg border border-neutral-300 p-4 dark:border-neutral-700">
          <ModeSettings settings={settings} onChange={props.onSettings} />
          <PoemFilter poems={poems} excluded={excluded} onChange={props.onExcluded} />
          {outcome && <p className={labelCls}>Changes apply from the next card.</p>}
        </div>
      )}

      {!card ? (
        <p className="py-16 text-center font-serif text-2xl">Tick at least one poem under “Mode & poems”.</p>
      ) : (
        <main key={card.key} className="space-y-8 pt-4">
          <div className={`${labelCls} flex justify-between`}>
            <span>{LABELS[card.mode]}</span>
            <span>
              {state ? `Level ${state.level} of ${MAX_LEVEL}` : "New"}
              {state && state.relearn > 0 ? ` · ${state.relearn} more to relearn` : ""}
            </span>
          </div>

          <Question card={card} poems={poems} settings={settings} done={!!outcome} onGraded={graded} />

          {outcome && (
            <section className="space-y-6">
              <h3
                role="status"
                className={`font-mono text-sm uppercase tracking-widest ${
                  correct ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                }`}
              >
                {correct ? "Correct" : "Not quite"}
              </h3>
              {outcome.reviews.map((r, i) => (
                <ReviewBlock key={i} review={r} />
              ))}
              {outcome.note && <p className="font-mono text-xs text-neutral-500">{outcome.note}</p>}
              {outcome.retypes.length > 0 && !cleared && (
                <RetypeGate items={outcome.retypes} onCleared={() => setCleared(true)} />
              )}
              <div className="flex justify-end">
                <button
                  ref={nextRef}
                  type="button"
                  className={primaryBtn}
                  disabled={!canAdvance}
                  onClick={next}
                  onKeyDown={(e) => e.repeat && e.preventDefault()}
                >
                  Next <ArrowRight size={14} />
                </button>
              </div>
            </section>
          )}
        </main>
      )}
    </div>
  );
}
