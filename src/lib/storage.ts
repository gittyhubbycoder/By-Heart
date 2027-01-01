import { emptyProgress, type Progress } from "./srs";

export type Mode = "match" | "cloze" | "half" | "recall" | "firstword" | "letter" | "runthrough" | "mix";

export interface Settings {
  mode: Mode;
  matchStyle: "choice" | "type";
  askPoet: boolean;
  clozePct: number;
  recallScope: "one" | "all";
}

export interface AppState {
  raw: string;
  /** poem ids unticked in the filter */
  excluded: string[];
  settings: Settings;
  progress: Progress;
  dark: boolean;
}

const KEY = "by-heart:v1";

export function loadState(): AppState {
  const defaults: AppState = {
    raw: "",
    excluded: [],
    settings: { mode: "match", matchStyle: "choice", askPoet: false, clozePct: 35, recallScope: "one" },
    progress: emptyProgress(),
    dark: window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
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
