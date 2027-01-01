/** Leitner-style scheduling, measured in cards answered rather than days. */
export interface CardState {
  level: number;
  /** step at which the card should next appear */
  due: number;
  /** correct answers in a row still required after a miss */
  relearn: number;
}

export interface Progress {
  step: number;
  streak: number;
  cards: Record<string, CardState>;
}

export const MAX_LEVEL = 5;
export const MASTERED_LEVEL = 3;
const INTERVALS = [1, 4, 8, 16, 32, 64];

export const emptyProgress = (): Progress => ({ step: 0, streak: 0, cards: {} });

/** Reappear as the 2nd or 3rd card from now. */
const soon = (step: number) => step + 1 + Math.floor(Math.random() * 2);

export function applyResults(
  p: Progress,
  results: { id: string; correct: boolean }[],
  deferId?: string,
): Progress {
  const step = p.step + 1;
  const cards = { ...p.cards };
  for (const { id, correct } of results) {
    const c = cards[id] ?? { level: 0, due: step, relearn: 0 };
    if (!correct) {
      cards[id] = { level: 0, relearn: 2, due: soon(step) };
    } else if (c.relearn > 1) {
      cards[id] = { level: 0, relearn: c.relearn - 1, due: soon(step) };
    } else {
      const level = c.relearn === 1 ? 1 : Math.min(MAX_LEVEL, c.level + 1);
      cards[id] = { level, relearn: 0, due: step + INTERVALS[level] };
    }
  }
  if (deferId && cards[deferId]) cards[deferId] = { ...cards[deferId], due: soon(step) };
  const allCorrect = results.every((r) => r.correct);
  return { step, cards, streak: allCorrect ? p.streak + 1 : 0 };
}

const pickRandom = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function pickNext(ids: string[], p: Progress, lastId?: string): string | undefined {
  const pool = ids.length > 1 ? ids.filter((id) => id !== lastId) : ids;
  const seen = pool.filter((id) => p.cards[id]);
  const due = seen
    .filter((id) => p.cards[id].due <= p.step)
    .sort((a, b) => p.cards[a].due - p.cards[b].due || p.cards[a].level - p.cards[b].level);

  const relearn = due.find((id) => p.cards[id].relearn > 0);
  if (relearn) return relearn;
  if (due.length) return due[0];

  const fresh = pool.filter((id) => !p.cards[id]);
  if (fresh.length) return pickRandom(fresh);

  return [...seen].sort((a, b) => p.cards[a].due - p.cards[b].due)[0];
}

export function stats(ids: string[], p: Progress) {
  let mastered = 0;
  let learning = 0;
  for (const id of ids) {
    const c = p.cards[id];
    if (!c) continue;
    if (c.level >= MASTERED_LEVEL) mastered++;
    else learning++;
  }
  return { total: ids.length, mastered, learning, streak: p.streak };
}
