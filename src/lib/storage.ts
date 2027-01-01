import { emptyProgress, type Progress } from "./srs";

export type Mode =
  | "match"
  | "cloze"
  | "half"
  | "recall"
  | "firstword"
  | "letter"
  | "explanation"
  | "runthrough"
  | "mix";

export interface Settings {
  mode: Mode;
  matchStyle: "choice" | "type";
  askPoet: boolean;
  clozePct: number;
  recallScope: "one" | "all";
  /** how many leading words are shown as a cue in cue-based modes */
  cueWords: number;
  /** whether the poem title is shown as a hint */
  showPoemName: boolean;
}

export interface AppState {
  raw: string;
  /** quote ids ticked for the next session */
  selected: string[];
  settings: Settings;
  progress: Progress;
  dark: boolean;
  theme: string;
}

const KEY = "by-heart:v2";

export function loadState(): AppState {
  const defaults: AppState = {
    raw: "",
    selected: [],
    settings: {
      mode: "match",
      matchStyle: "choice",
      askPoet: false,
      clozePct: 35,
      recallScope: "one",
      cueWords: 1,
      showPoemName: true,
    },
    progress: emptyProgress(),
    dark: window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
    theme: "slate",
  };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved) return defaults;
    return {
      ...defaults,
      ...saved,
      settings: { ...defaults.settings, ...saved.settings },
      progress: { ...defaults.progress, ...saved.progress },
    };
  } catch {
    return defaults;
  }
}

export function saveState(state: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full or unavailable: the session still works
  }
}
