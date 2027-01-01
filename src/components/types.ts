import type { Poem, Quote } from "../lib/parser";

export type QuestionMode =
  | "match"
  | "cloze"
  | "half"
  | "recall"
  | "firstword"
  | "letter"
  | "explanation"
  | "runthrough";

export interface Card {
  key: number;
  quote: Quote;
  poem: Poem;
  mode: QuestionMode;
  /** cloze: hidden word indexes */
  blanks: number[];
  /** multiple choice */
  titleOptions: string[];
  poetOptions: string[];
  /** leading-words cue, extended until it uniquely identifies the quote in the deck */
  cue: string;
}

export type Review =
  | { kind: "quote"; label?: string; expected: string; typed: string }
  | { kind: "field"; label: string; expected: string; typed: string; ok: boolean };

export interface RetypeItem {
  label: string;
  expected: string;
  check: (value: string) => boolean;
}

export interface Outcome {
  results: { id: string; correct: boolean }[];
  reviews: Review[];
  retypes: RetypeItem[];
  /** scheduled card that was not actually answered */
  deferId?: string;
  note?: string;
}
