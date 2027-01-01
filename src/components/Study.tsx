import { useEffect, useMemo, useRef, useState } from "react";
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
  runthrough: "Run Through",
};

/** Run Through is a separate practice pass, never mixed into Smart Mix. */
const MIX_MODES = (Object.keys(LABELS) as QuestionMode[]).filter((m) => m !== "runthrough");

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
  opts: { keepId?: string; lastId?: string; lastMode?: QuestionMode; forcedId?: string },
): Card | null {
  const { poems, excluded, settings, progress } = props;
  const deck = deckOf(poems, excluded);
  const ids = deck.map((d) => d.quote.id);
  const id =
    (opts.forcedId && ids.includes(opts.forcedId) ? opts.forcedId : null) ??
    (opts.keepId && ids.includes(opts.keepId) ? opts.keepId : null) ??
    pickNext(ids, progress, opts.lastId);
  const found = deck.find((d) => d.quote.id === id);
  if (!found) return null;
  const { quote, poem } = found;

  const mode =
    settings.mode === "mix"
      ? shuffle(MIX_MODES.filter((m) => m !== opts.lastMode))[0]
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
  const deck = useMemo(() => deckOf(poems, excluded), [poems, excluded]);
  const deckKey = deck.map((d) => d.quote.id).join("");
  const isRun = settings.mode === "runthrough";

  interface Run {
    key: string;
    order: string[];
    index: number;
  }
  const makeRun = (key: string): Run => ({ key, order: shuffle(deck.map((d) => d.quote.id)), index: 0 });

  // The Run Through pass: every quote of the deck, shuffled, asked once.
  const [run, setRun] = useState<Run | null>(() => (isRun ? makeRun("") : null));
  const [card, setCard] = useState(() =>
    isRun && run ? makeCard(props, { forcedId: run.order[run.index] }) : makeCard(props, {}),
  );
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [cleared, setCleared] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  const [runStats, setRunStats] = useState({ correct: 0, total: 0 });
  const [finished, setFinished] = useState(false);

  const canAdvance = !!outcome && (cleared || outcome.retypes.length === 0);

  // Apply changed options straight away, but never let them skip a pending correction.
  const signature = JSON.stringify([settings, excluded]);
  const applied = useRef(signature);
  useEffect(() => {
    if (outcome || applied.current === signature || isRun) return;
    applied.current = signature;
    setCard(makeCard(props, { keepId: card?.quote.id }));
  });

  // (Re)build the run whenever the deck changes or the mode is toggled.
  useEffect(() => {
    if (!isRun) {
      setRun(null);
      return;
    }
    setFinished(false);
    setRunStats({ correct: 0, total: 0 });
    setOutcome(null);
    setCleared(false);
    setRun(makeRun(deckKey));
  }, [isRun, deckKey]);

  // Serve the next card of the run, or finish the pass.
  useEffect(() => {
    if (!isRun || !run || outcome) return;
    if (run.index >= run.order.length) {
      setFinished(true);
      return;
    }
    setFinished(false);
    setCard(makeCard(props, { forcedId: run.order[run.index] }));
  }, [isRun, run, outcome]);

  const startRun = () => {
    setRunStats({ correct: 0, total: 0 });
    setFinished(false);
    setOutcome(null);
    setCleared(false);
    setRun(makeRun(deckKey));
    window.scrollTo({ top: 0 });
  };

  const next = () => {
    if (!canAdvance) return;
    applied.current = signature;
    if (isRun && run) {
      setRun({ ...run, index: run.index + 1 });
    } else {
      setCard(makeCard(props, { lastId: card?.quote.id, lastMode: card?.mode }));
    }
    setOutcome(null);
    setCleared(false);
    window.scrollTo({ top: 0 });
  };

  const graded = (o: Outcome) => {
    setOutcome(o);
    if (isRun) {
      // No spaced repetition: the pass leaves the stored progress untouched.
      setRunStats((s) => ({
        total: s.total + o.results.length,
        correct: s.correct + o.results.filter((r) => r.correct).length,
      }));
    } else {
      props.onProgress(applyResults(progress, o.results, o.deferId));
    }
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

  if (!card) {
    return (
      <div className="space-y-6">
        <TopBar showOptions={showOptions} setShowOptions={setShowOptions} onExit={props.onExit} />
        {showOptions && (
          <OptionsPanel {...props} outcome={outcome} />
        )}
        <p className="py-16 text-center font-serif text-2xl">Tick at least one poem under “Mode & poems”.</p>
      </div>
    );
  }

  if (isRun && finished) {
    return (
      <div className="space-y-6">
        <TopBar showOptions={showOptions} setShowOptions={setShowOptions} onExit={props.onExit} />
        {showOptions && (
          <OptionsPanel {...props} outcome={outcome} />
        )}
        <RunComplete correct={runStats.correct} total={runStats.total} onExit={props.onExit} onAgain={startRun} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar showOptions={showOptions} setShowOptions={setShowOptions} onExit={props.onExit} />
      {showOptions && (
        <div className="space-y-6 rounded-lg border border-neutral-300 p-4 dark:border-neutral-700">
          <ModeSettings settings={settings} onChange={props.onSettings} />
          <PoemFilter poems={poems} excluded={excluded} onChange={props.onExcluded} />
          {outcome && <p className={labelCls}>Changes apply from the next card.</p>}
        </div>
      )}

      <main key={card.key} className="space-y-8 pt-4">
        <div className={`${labelCls} flex justify-between`}>
          <span>{LABELS[card.mode]}</span>
          <span>
            {isRun && run
              ? `Quote ${run.index + 1} of ${run.order.length}`
              : state
                ? `Level ${state.level} of ${MAX_LEVEL}`
                : "New"}
            {!isRun && state && state.relearn > 0 ? ` · ${state.relearn} more to relearn` : ""}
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
    </div>
  );
}

function TopBar({
  showOptions,
  setShowOptions,
  onExit,
}: {
  showOptions: boolean;
  setShowOptions: (v: boolean) => void;
  onExit: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" className={ghostBtn} onClick={onExit}>
        <ArrowLeft size={14} /> Library
      </button>
      <button
        type="button"
        className={ghostBtn}
        aria-expanded={showOptions}
        onClick={() => setShowOptions(!showOptions)}
      >
        <SlidersHorizontal size={14} /> Mode & poems
      </button>
    </div>
  );
}

function OptionsPanel(props: {
  poems: Poem[];
  excluded: string[];
  settings: Settings;
  progress: Progress;
  onProgress: (p: Progress) => void;
  onSettings: (s: Settings) => void;
  onExcluded: (ids: string[]) => void;
  onExit: () => void;
  outcome: Outcome | null;
}) {
  return (
    <div className="space-y-6 rounded-lg border border-neutral-300 p-4 dark:border-neutral-700">
      <ModeSettings settings={props.settings} onChange={props.onSettings} />
      <PoemFilter poems={props.poems} excluded={props.excluded} onChange={props.onExcluded} />
      {props.outcome && <p className={labelCls}>Changes apply from the next card.</p>}
    </div>
  );
}

function RunComplete({
  correct,
  total,
  onExit,
  onAgain,
}: {
  correct: number;
  total: number;
  onExit: () => void;
  onAgain: () => void;
}) {
  return (
    <div className="space-y-6 py-16 text-center">
      <h2 className="font-serif text-3xl">Run complete</h2>
      <p className="font-mono text-sm text-neutral-600 dark:text-neutral-400">
        {correct} of {total} quotes correct
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className={ghostBtn} onClick={onExit}>
          <ArrowLeft size={14} /> Library
        </button>
        <button type="button" className={primaryBtn} onClick={onAgain}>
          <ArrowRight size={14} /> Run again
        </button>
      </div>
    </div>
  );
}
