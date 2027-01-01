import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { CornerDownLeft } from "lucide-react";
import type { Poem } from "../lib/parser";
import { diffWords, nearlySame, poetMatches, sameText, segments, words } from "../lib/grading";
import type { Settings } from "../lib/storage";
import type { Card, Outcome, RetypeItem, Review } from "./types";
import { ghostBtn, inputCls, labelCls, plainTyping, primaryBtn } from "./ui";

interface Props {
  card: Card;
  poems: Poem[];
  settings: Settings;
  done: boolean;
  onGraded: (o: Outcome) => void;
}

const quoteCls = "font-serif text-3xl leading-relaxed sm:text-4xl sm:leading-relaxed";

const quoteRetype = (expected: string, label = "Type the correct quote"): RetypeItem => ({
  label,
  expected,
  check: (v) => sameText(expected, v),
});

function Title({ poem, prompt }: { poem: Poem; prompt: string }) {
  return (
    <header>
      <div className={labelCls}>{prompt}</div>
      <h2 className="mt-1 font-serif text-2xl italic">{poem.title}</h2>
    </header>
  );
}

/** The poem-name hint, hidden when the session is set up not to show it. */
function Hint({ poem, prompt, show }: { poem: Poem; prompt: string; show: boolean }) {
  return show ? <Title poem={poem} prompt={prompt} /> : null;
}

/** The first `n` words of a quote, used as a cue. */
function cueOf(text: string, n: number): string {
  return words(text).slice(0, Math.max(1, n)).join(" ");
}

function Actions({ onGiveUp, disabled, children }: { onGiveUp: () => void; disabled: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" className={ghostBtn} onClick={onGiveUp}>
        I don’t know
      </button>
      {children}
      <button type="submit" className={primaryBtn} disabled={disabled}>
        Check <CornerDownLeft size={14} />
      </button>
    </div>
  );
}

const prevent = (fn: () => void) => (e: FormEvent) => {
  e.preventDefault();
  fn();
};

/** Enter submits, Shift+Enter makes a new line. */
const onEnter = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
  e.preventDefault();
  if (!e.repeat) fn();
};

/* ---------- Mode 1: Poem Match ---------- */

function Match({ card, poems, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const choice = settings.matchStyle === "choice";
  const askPoet = settings.askPoet && !!poem.poet;
  const [title, setTitle] = useState("");
  const [poet, setPoet] = useState("");

  // The same line may belong to more than one poem: accept any of them.
  const owners = poems.filter((p) => p.quotes.some((q) => sameText(q.text, quote.text)));

  const grade = (t: string, p: string) => {
    if (done) return;
    const owner = owners.find((o) => sameText(o.title, t)) ?? poem;
    const titleOk = sameText(owner.title, t);
    const poetOk = !askPoet || poetMatches(owner.poet, p);
    const reviews: Review[] = [{ kind: "field", label: "Poem", expected: owner.title, typed: t, ok: titleOk }];
    const retypes: RetypeItem[] = [];
    if (askPoet) reviews.push({ kind: "field", label: "Poet", expected: owner.poet, typed: p, ok: poetOk });
    if (!choice && !titleOk)
      retypes.push({ label: "Type the correct poem title", expected: owner.title, check: (v) => sameText(owner.title, v) });
    if (!choice && !poetOk)
      retypes.push({ label: "Type the correct poet", expected: owner.poet, check: (v) => poetMatches(owner.poet, v) });
    onGraded({ results: [{ id: quote.id, correct: titleOk && poetOk }], reviews, retypes });
  };

  const pick = (kind: "title" | "poet", value: string) => {
    const t = kind === "title" ? value : title;
    const p = kind === "poet" ? value : poet;
    setTitle(t);
    setPoet(p);
    if (t && (!askPoet || p)) grade(t, p);
  };

  // Number keys choose options: titles first, then poets.
  useEffect(() => {
    if (!choice || done) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLInputElement;
      if (target.tagName === "TEXTAREA" || target.type === "text") return;
      const i = Number(e.key) - 1;
      const kind = title && askPoet ? "poet" : "title";
      const value = (kind === "poet" ? card.poetOptions : card.titleOptions)[i];
      if (value) pick(kind, value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const options = (kind: "title" | "poet", list: string[], selected: string, numbered: boolean) => (
    <div>
      <div className={`${labelCls} mb-2`}>{kind === "title" ? "Which poem?" : "Which poet?"}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((o, i) => (
          <button
            key={o}
            type="button"
            aria-pressed={selected === o}
            onClick={() => pick(kind, o)}
            className={`flex items-baseline gap-3 rounded-md border px-4 py-3 text-left font-serif text-xl ${
              selected === o
                ? "border-neutral-950 ring-1 ring-neutral-950 dark:border-neutral-50 dark:ring-neutral-50"
                : "border-neutral-300 hover:border-neutral-950 dark:border-neutral-700 dark:hover:border-neutral-50"
            }`}
          >
            <span className="font-mono text-xs text-neutral-500">{numbered ? i + 1 : ""}</span>
            {o}
          </button>
        ))}
      </div>
    </div>
  );

  const submitTyped = () => {
    if (title.trim() && (!askPoet || poet.trim())) grade(title, poet);
  };

  return (
    <div className="space-y-8">
      <blockquote className={quoteCls}>“{quote.text}”</blockquote>
      {!done && choice && (
        <div className="space-y-5">
          {options("title", card.titleOptions, title, !(title && askPoet))}
          {askPoet && options("poet", card.poetOptions, poet, !!title)}
        </div>
      )}
      {!done && !choice && (
        <form onSubmit={prevent(submitTyped)} className="space-y-4">
          <label className="block">
            <span className={labelCls}>Poem title</span>
            <input autoFocus className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} {...plainTyping} />
          </label>
          {askPoet && (
            <label className="block">
              <span className={labelCls}>Poet (full name or surname)</span>
              <input className={inputCls} value={poet} onChange={(e) => setPoet(e.target.value)} {...plainTyping} />
            </label>
          )}
          <Actions onGiveUp={() => grade("", "")} disabled={!title.trim() || (askPoet && !poet.trim())} />
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 2: Fill in the blank ---------- */

function Cloze({ card, settings, done, onGraded }: Props) {
  const { quote, poem, blanks } = card;
  const [values, setValues] = useState<Record<number, string>>({});
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const filled = blanks.some((b) => values[b]?.trim());

  const grade = (v: Record<number, string>) => {
    if (done) return;
    const typed = segments(quote.text)
      .map((s) => (blanks.includes(s.word) ? ` ${v[s.word] ?? ""} ` : s.text))
      .join("");
    const correct = nearlySame(quote.text, typed);
    onGraded({
      results: [{ id: quote.id, correct }],
      reviews: [{ kind: "quote", expected: quote.text, typed }],
      retypes: correct ? [] : [quoteRetype(quote.text)],
    });
  };

  return (
    <div className="space-y-8">
      <Hint poem={poem} prompt="Fill in the missing words" show={settings.showPoemName} />
      {!done && (
        <form onSubmit={prevent(() => filled && grade(values))} className="space-y-8">
          <div className={quoteCls}>
            {segments(quote.text).map((s, i) => {
              const n = blanks.indexOf(s.word);
              if (n < 0) return <span key={i}>{s.text}</span>;
              return (
                <input
                  key={i}
                  ref={(el) => {
                    refs.current[n] = el;
                  }}
                  autoFocus={n === 0}
                  aria-label={`Blank ${n + 1} of ${blanks.length}`}
                  value={values[s.word] ?? ""}
                  onChange={(e) => setValues({ ...values, [s.word]: e.target.value })}
                  onKeyDown={(e) => {
                    // A blank holds one word, so space moves on just like Tab.
                    if (e.key === " ") {
                      e.preventDefault();
                      refs.current[n + 1]?.focus();
                    }
                  }}
                  // Width follows what is typed, never the hidden word.
                  style={{ width: `${Math.max(5, (values[s.word]?.length ?? 0) + 1)}ch` }}
                  className="mx-0.5 max-w-full border-b-2 border-neutral-400 bg-neutral-100 px-1 text-center outline-none focus:border-neutral-950 dark:bg-neutral-900 dark:focus:border-neutral-50"
                  {...plainTyping}
                />
              );
            })}
          </div>
          <Actions onGiveUp={() => grade({})} disabled={!filled}>
            <span className={`${labelCls} hidden sm:inline`}>Tab / Space: next blank</span>
          </Actions>
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 3: First half / second half ---------- */

export function splitOpening(text: string) {
  const total = words(text).length;
  const n = total >= 8 ? 4 : Math.max(0, Math.min(3, total - 1));
  const segs = segments(text);
  const cut = n ? segs.findIndex((s) => s.word === n - 1) + 1 : 0;
  const join = (a: typeof segs) => a.map((s) => s.text).join("");
  return { opening: join(segs.slice(0, cut)), rest: join(segs.slice(cut)) };
}

function Half({ card, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const [value, setValue] = useState("");
  const { opening, rest } = splitOpening(quote.text);

  const grade = (v: string) => {
    if (done) return;
    // Typing the whole quote, opening included, is also accepted.
    const whole = sameText(quote.text, v);
    const typed = whole ? v : `${opening} ${v}`;
    const correct = whole || nearlySame(rest, v);
    onGraded({
      results: [{ id: quote.id, correct }],
      reviews: [{ kind: "quote", expected: quote.text, typed: correct ? quote.text : typed }],
      retypes: correct ? [] : [quoteRetype(quote.text, "Type the whole correct quote")],
    });
  };
  const submit = () => value.trim() && grade(value);

  return (
    <div className="space-y-8">
      <Hint poem={poem} prompt="Complete the quote" show={settings.showPoemName} />
      <blockquote className={quoteCls}>{opening} …</blockquote>
      {!done && (
        <form onSubmit={prevent(submit)} className="space-y-4">
          <textarea
            autoFocus
            rows={3}
            aria-label="Rest of the quote"
            className={inputCls}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onEnter(submit)}
            {...plainTyping}
          />
          <Actions onGiveUp={() => grade("")} disabled={!value.trim()} />
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 4: Rapid recall ---------- */

function Recall({ card, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const all = settings.recallScope === "all";
  const count = all ? poem.quotes.length : 1;
  const [values, setValues] = useState<string[]>(() => Array(count).fill(""));
  const refs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const filled = values.some((v) => v.trim());

  const gradeOne = (v: string) => {
    // Score the answer against whichever quote of this poem it is closest to.
    const best = poem.quotes
      .map((q) => ({ q, d: diffWords(q.text, v) }))
      .sort((a, b) => b.d.similarity - a.d.similarity || Number(b.q.id === quote.id) - Number(a.q.id === quote.id))[0];
    const target = best.d.similarity >= 0.3 ? best.q : quote;
    const correct = nearlySame(target.text, v);
    const other = target.id !== quote.id;
    onGraded({
      results: [{ id: target.id, correct }],
      reviews: [{ kind: "quote", expected: target.text, typed: v }],
      retypes: correct ? [] : [quoteRetype(target.text)],
      deferId: other ? quote.id : undefined,
      note: other && correct ? "Counted. A different quote from this poem is still due." : undefined,
    });
  };

  const gradeAll = (answers: string[]) => {
    // Pair each box with its closest quote, best pairs first. Order does not matter.
    const pairs = answers
      .flatMap((a, ai) => poem.quotes.map((q, qi) => ({ ai, qi, s: diffWords(q.text, a).similarity })))
      .sort((x, y) => y.s - x.s);
    const match = new Map<number, number>();
    const used = new Set<number>();
    for (const p of pairs) {
      if (match.has(p.qi) || used.has(p.ai)) continue;
      match.set(p.qi, p.ai);
      used.add(p.ai);
    }
    const graded = poem.quotes.map((q, qi) => {
      const typed = answers[match.get(qi)!] ?? "";
      return { q, typed, correct: nearlySame(q.text, typed) };
    });
    onGraded({
      results: graded.map((g) => ({ id: g.q.id, correct: g.correct })),
      reviews: graded.map((g, i) => ({
        kind: "quote",
        label: `Quote ${i + 1}`,
        expected: g.q.text,
        typed: g.typed,
      })),
      retypes: graded.filter((g) => !g.correct).map((g) => quoteRetype(g.q.text)),
    });
  };

  const grade = (v: string[]) => {
    if (done) return;
    if (all) gradeAll(v);
    else gradeOne(v[0]);
  };
  const submit = () => filled && grade(values);

  return (
    <div className="space-y-8">
      <Hint poem={poem} prompt={all ? `Write all ${count} quotes, in any order` : "Write one quote from memory"} show={settings.showPoemName} />
      {!done && (
        <form onSubmit={prevent(submit)} className="space-y-4">
          {values.map((v, i) => (
            <textarea
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              autoFocus={i === 0}
              rows={all ? 2 : 4}
              aria-label={all ? `Quote ${i + 1}` : "Quote"}
              placeholder={all ? `Quote ${i + 1}` : ""}
              className={inputCls}
              value={v}
              onChange={(e) => setValues(values.map((x, j) => (j === i ? e.target.value : x)))}
              onKeyDown={onEnter(() => (i < count - 1 ? refs.current[i + 1]?.focus() : submit()))}
              {...plainTyping}
            />
          ))}
          <Actions onGiveUp={() => grade(Array(count).fill(""))} disabled={!filled} />
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 5: First word hint ---------- */

function FirstWord({ card, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const [value, setValue] = useState("");
  const cue = cueOf(quote.text, settings.cueWords);

  const grade = (v: string) => {
    if (done) return;
    const correct = nearlySame(quote.text, v);
    onGraded({
      results: [{ id: quote.id, correct }],
      reviews: [{ kind: "quote", expected: quote.text, typed: v }],
      retypes: correct ? [] : [quoteRetype(quote.text)],
    });
  };
  const submit = () => value.trim() && grade(value);

  return (
    <div className="space-y-8">
      <Hint poem={poem} prompt="The first word is given — write the whole quote" show={settings.showPoemName} />
      <blockquote className={quoteCls}>{cue} …</blockquote>
      {!done && (
        <form onSubmit={prevent(submit)} className="space-y-4">
          <textarea
            autoFocus
            rows={4}
            aria-label="The quote"
            className={inputCls}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onEnter(submit)}
            {...plainTyping}
          />
          <Actions onGiveUp={() => grade("")} disabled={!value.trim()} />
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 6: First letter hint ---------- */

function FirstLetter({ card, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const [value, setValue] = useState("");
  // Skip any leading punctuation so the hint is always a real letter.
  const letter = quote.text.match(/[\p{L}\p{N}]/u)?.[0] ?? "";

  const grade = (v: string) => {
    if (done) return;
    const correct = nearlySame(quote.text, v);
    onGraded({
      results: [{ id: quote.id, correct }],
      reviews: [{ kind: "quote", expected: quote.text, typed: v }],
      retypes: correct ? [] : [quoteRetype(quote.text)],
    });
  };
  const submit = () => value.trim() && grade(value);

  return (
    <div className="space-y-8">
      <Hint poem={poem} prompt="The first letter is given — write the whole quote" show={settings.showPoemName} />
      <blockquote className={quoteCls}>{letter} …</blockquote>
      {!done && (
        <form onSubmit={prevent(submit)} className="space-y-4">
          <textarea
            autoFocus
            rows={4}
            aria-label="The quote"
            className={inputCls}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onEnter(submit)}
            {...plainTyping}
          />
          <Actions onGiveUp={() => grade("")} disabled={!value.trim()} />
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 7: Run Through ---------- */

function RunThrough({ card, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const [value, setValue] = useState("");
  const cue = cueOf(quote.text, settings.cueWords);

  const grade = (v: string) => {
    if (done) return;
    const correct = nearlySame(quote.text, v);
    onGraded({
      results: [{ id: quote.id, correct }],
      reviews: [{ kind: "quote", expected: quote.text, typed: v }],
      // Run Through never blocks: right or wrong, it moves to the next quote.
      retypes: [],
    });
  };
  const submit = () => value.trim() && grade(value);

  return (
    <div className="space-y-8">
      <Hint poem={poem} prompt="First word is given — write the whole quote, then continue" show={settings.showPoemName} />
      <blockquote className={quoteCls}>{cue} …</blockquote>
      {!done && (
        <form onSubmit={prevent(submit)} className="space-y-4">
          <textarea
            autoFocus
            rows={4}
            aria-label="The quote"
            className={inputCls}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onEnter(submit)}
            {...plainTyping}
          />
          <Actions onGiveUp={() => grade("")} disabled={!value.trim()} />
        </form>
      )}
    </div>
  );
}

/* ---------- Mode 8: Explanation cue ---------- */

function ExplanationCue({ card, settings, done, onGraded }: Props) {
  const { quote, poem } = card;
  const [value, setValue] = useState("");
  // The explanation is the cue; fall back to the first word when none was given.
  const cue = quote.cue?.trim() || cueOf(quote.text, settings.cueWords);
  const isExplanation = !!quote.cue?.trim();

  const grade = (v: string) => {
    if (done) return;
    const correct = nearlySame(quote.text, v);
    onGraded({
      results: [{ id: quote.id, correct }],
      reviews: [{ kind: "quote", expected: quote.text, typed: v }],
      retypes: correct ? [] : [quoteRetype(quote.text)],
    });
  };
  const submit = () => value.trim() && grade(value);

  return (
    <div className="space-y-8">
      <Hint
        poem={poem}
        prompt={isExplanation ? "The explanation is given — write the whole quote" : "The first word is given — write the whole quote"}
        show={settings.showPoemName}
      />
      <blockquote className={quoteCls}>{cue}</blockquote>
      {!done && (
        <form onSubmit={prevent(submit)} className="space-y-4">
          <textarea
            autoFocus
            rows={4}
            aria-label="The quote"
            className={inputCls}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onEnter(submit)}
            {...plainTyping}
          />
          <Actions onGiveUp={() => grade("")} disabled={!value.trim()} />
        </form>
      )}
    </div>
  );
}

export function Question(props: Props) {
  const Component = {
    match: Match,
    cloze: Cloze,
    half: Half,
    recall: Recall,
    firstword: FirstWord,
    letter: FirstLetter,
    explanation: ExplanationCue,
    runthrough: RunThrough,
  }[props.card.mode];
  return <Component {...props} />;
}
