import { useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import { diffWords, nearlySame, segments, wordDistance } from "../lib/grading";
import type { RetypeItem, Review } from "./types";
import { inputCls, labelCls, plainTyping, primaryBtn } from "./ui";

const missingCls = "rounded-sm bg-red-100 px-0.5 font-semibold text-red-700 dark:bg-red-950 dark:text-red-300";
const extraCls = "text-neutral-500 line-through decoration-2 decoration-red-600 dark:text-neutral-400";

function Marked({ expected, typed }: { expected: string; typed: string }) {
  const diff = diffWords(expected, typed);
  return (
    <p className="font-serif text-2xl leading-relaxed">
      {diff.ops.length === 0 && <span className="text-neutral-500">—</span>}
      {diff.ops.map((op, i) => (
        <span key={i}>
          {op.type === "equal" && op.text}
          {op.type === "missing" && <ins className={`${missingCls} no-underline`}>{op.text}</ins>}
          {op.type === "extra" && <del className={extraCls}>{op.text}</del>}{" "}
        </span>
      ))}
    </p>
  );
}

function Exact({ expected, typed }: { expected: string; typed: string }) {
  const { missed } = diffWords(expected, typed);
  return (
    <p className="font-serif text-2xl leading-relaxed">
      {segments(expected).map((s, i) =>
        missed.has(s.word) ? (
          <span key={i} className={missingCls}>
            {s.text}
          </span>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </p>
  );
}

export function ReviewBlock({ review }: { review: Review }) {
  if (review.kind === "field") {
    return (
      <div className="flex items-start gap-3">
        {review.ok ? (
          <Check className="mt-1 shrink-0 text-emerald-600" size={20} aria-label="Correct" />
        ) : (
          <X className="mt-1 shrink-0 text-red-600" size={20} aria-label="Wrong" />
        )}
        <div>
          <div className={labelCls}>{review.label}</div>
          {!review.ok && review.typed && <del className={`${extraCls} mr-3 font-serif text-2xl`}>{review.typed}</del>}
          <span className="font-serif text-2xl">{review.expected}</span>
        </div>
      </div>
    );
  }

  const ok = nearlySame(review.expected, review.typed);
  const exact = diffWords(review.expected, review.typed).correct;
  const near = ok && !exact;
  return (
    <div>
      {review.label && <div className={`${labelCls} mb-1`}>{review.label}</div>}
      {ok ? (
        <div className="flex items-start gap-3">
          <Check className="mt-2 shrink-0 text-emerald-600" size={20} aria-label="Correct" />
          <div>
            {near ? (
              <>
                <Exact expected={review.expected} typed={review.typed} />
                <p className={`${labelCls} mt-1`}>
                  Accepted — {wordDistance(review.expected, review.typed)} word different
                </p>
              </>
            ) : (
              <p className="font-serif text-2xl leading-relaxed">{review.expected}</p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-px overflow-hidden rounded-md border border-neutral-300 bg-neutral-300 sm:grid-cols-2 dark:border-neutral-700 dark:bg-neutral-700">
          <div className="bg-neutral-50 p-4 dark:bg-neutral-950">
            <div className={`${labelCls} mb-2`}>Your answer</div>
            <Marked expected={review.expected} typed={review.typed} />
          </div>
          <div className="bg-neutral-50 p-4 dark:bg-neutral-950">
            <div className={`${labelCls} mb-2`}>Correct quote</div>
            <Exact expected={review.expected} typed={review.typed} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Blocks progress until every item has been typed correctly. */
export function RetypeGate({ items, onCleared }: { items: RetypeItem[]; onCleared: () => void }) {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [failed, setFailed] = useState<string | null>(null);
  const item = items[index];

  const submit = () => {
    if (!value.trim()) return;
    if (!item.check(value)) {
      setFailed(value);
      return;
    }
    setValue("");
    setFailed(null);
    if (index + 1 === items.length) onCleared();
    else setIndex(index + 1);
  };

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-3 border-t-2 border-neutral-950 pt-5 dark:border-neutral-50"
    >
      <div className={labelCls}>
        {item.label} to continue{items.length > 1 ? ` (${index + 1}/${items.length})` : ""}
      </div>
      {items.length > 1 && <p className="font-serif text-xl">{item.expected}</p>}
      <textarea
        key={index}
        autoFocus
        rows={2}
        aria-label={item.label}
        className={inputCls}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (!e.repeat) submit();
        }}
        onPaste={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        {...plainTyping}
      />
      {failed !== null && (
        <div role="alert" className="rounded-md border border-red-300 p-3 dark:border-red-900">
          <div className={`${labelCls} mb-1 !text-red-600`}>Not exact yet</div>
          <Marked expected={item.expected} typed={failed} />
        </div>
      )}
      <div className="flex justify-end">
        <button type="submit" className={primaryBtn} disabled={!value.trim()}>
          Confirm
        </button>
      </div>
    </form>
  );
}
