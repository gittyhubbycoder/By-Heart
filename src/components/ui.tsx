export const inputCls =
  "w-full rounded-md border border-neutral-400 bg-neutral-50 px-3 py-2 font-serif text-xl text-neutral-950 outline-none focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-50 dark:focus:border-neutral-50 dark:focus:ring-neutral-50";

export const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-md bg-neutral-950 px-5 py-2.5 font-mono text-sm text-neutral-50 outline-offset-2 hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-30 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-300";

export const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-md border border-neutral-300 px-3 py-2 font-mono text-xs hover:border-neutral-950 dark:border-neutral-700 dark:hover:border-neutral-50";

export const labelCls = "font-mono text-[11px] uppercase tracking-widest text-neutral-500 dark:text-neutral-400";

/** Stops phones and browsers from correcting or suggesting words. */
export const plainTyping = {
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
} as const;
