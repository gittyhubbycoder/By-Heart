/**
 * Word-level grading. Case, punctuation, "/", dashes and line breaks are ignored.
 * Every word and its spelling must match.
 */
const WORD = /[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{N}\p{M}]+)*/gu;

// Here the apostrophe changes which word it is, so it is required.
const APOSTROPHE_MATTERS = new Set([
  "we'll", "we're", "we'd", "he'll", "he'd", "she'll", "she'd", "i'll", "it's",
]);

export function normWord(word: string): string {
  const w = word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/’/g, "'");
  if (APOSTROPHE_MATTERS.has(w)) return w;
  const bare = w.replace(/'/g, "");
  return bare;
}

export interface Segment {
  text: string;
  /** index among words, or -1 for separators */
  word: number;
}

export function segments(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(WORD)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), word: -1 });
    out.push({ text: m[0], word: n++ });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), word: -1 });
  return out;
}

export const words = (text: string): string[] => text.match(WORD) ?? [];

export const sameText = (a: string, b: string) => {
  const x = words(a).map(normWord);
  const y = words(b).map(normWord);
  return x.length === y.length && x.every((w, i) => w === y[i]);
};

export type DiffOp =
  | { type: "equal"; text: string }
  | { type: "missing"; text: string; index: number }
  | { type: "extra"; text: string };

export interface Diff {
  ops: DiffOp[];
  correct: boolean;
  /** indexes of expected words the user did not produce */
  missed: Set<number>;
  /** 0..1 */
  similarity: number;
}

export function diffWords(expected: string, typed: string): Diff {
  const e = words(expected);
  const t = words(typed);
  const en = e.map(normWord);
  const tn = t.map(normWord);
  const dp = Array.from({ length: e.length + 1 }, () => new Array<number>(t.length + 1).fill(0));
  for (let i = e.length - 1; i >= 0; i--) {
    for (let j = t.length - 1; j >= 0; j--) {
      dp[i][j] = en[i] === tn[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops: DiffOp[] = [];
  const missed = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < e.length || j < t.length) {
    if (i < e.length && j < t.length && en[i] === tn[j]) {
      ops.push({ type: "equal", text: t[j] });
      i++;
      j++;
    } else if (j < t.length && (i >= e.length || dp[i][j + 1] >= dp[i + 1][j])) {
      ops.push({ type: "extra", text: t[j++] });
    } else {
      missed.add(i);
      ops.push({ type: "missing", text: e[i], index: i });
      i++;
    }
  }
  return {
    ops,
    missed,
    correct: ops.every((o) => o.type === "equal"),
    similarity: e.length + t.length ? (2 * dp[0][0]) / (e.length + t.length) : 0,
  };
}

/**
 * Word-level edit distance: one substitution (a misspelling), one dropped
 * word or one extra word all count as a single difference.
 */
export function wordDistance(a: string, b: string): number {
  const x = words(a).map(normWord);
  const y = words(b).map(normWord);
  const dp = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = 0; i <= x.length; i++) dp[i][0] = i;
  for (let j = 0; j <= y.length; j++) dp[0][j] = j;
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
  }
  return dp[x.length][y.length];
}

/**
 * Correct if the answer is exact or differs by at most `max` words, so a
 * single slip (typo, dropped or extra word) still counts.
 */
export const nearlySame = (a: string, b: string, max = 1) => wordDistance(a, b) <= max;

/**
 * Leading-words cue, extended word by word until no other text in `others`
 * shares it — so quotes that start with the same word stay distinguishable.
 */
export function disambiguatedCue(text: string, others: string[], cueWords: number): string {
  const leading = (t: string, k: number) => words(t).slice(0, k).join(" ");
  let n = Math.max(1, cueWords);
  while (n < words(text).length && others.some((o) => leading(o, n) === leading(text, n))) {
    n++;
  }
  return leading(text, n);
}

/** Full name or surname is accepted. */
export function poetMatches(poet: string, typed: string): boolean {
  if (sameText(poet, typed)) return true;
  const parts = words(poet);
  return parts.length > 1 && sameText(parts[parts.length - 1], typed);
}
