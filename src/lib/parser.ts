export interface Quote {
  id: string;
  poemId: string;
  text: string;
  /** Explanation cue, when the source (e.g. a CSV) provides one. */
  cue?: string;
}

export interface Poem {
  id: string;
  title: string;
  poet: string;
  dates: string;
  quotes: Quote[];
  declared: number | null;
}

export interface ParseResult {
  poems: Poem[];
  warnings: string[];
}

const NUMBERED = /^(?:#{1,6}\s*)?(?:\*\*|__)?\s*\d{1,3}\s*[.)]\s+(.+?)\s*$/;
const BULLET = /^(?:[•●▪◦‣·]\s*|[-–—]\s+|\*(?!\*)\s*)(.*)$/;
const COUNT = /\s*\(\s*(\d+)\s*(?:quotes?)?\s*\)\s*:?$/i;
const OPEN = `'"‘“`;
const CLOSE = `'"’”`;

const unbold = (s: string) => s.replace(/\*\*|__/g, "").trim();

export function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function cleanQuote(raw: string): string {
  let q = raw.trim();
  // Drop a trailing item count such as "(7)"
  q = q.replace(/\s*\(\s*\d+\s*\)$/, "");
  // 'quote'.  ->  'quote.'
  q = q.replace(/(['"’”])([.,;:])$/, "$2$1");
  const first = q.charAt(0);
  const last = q.charAt(q.length - 1);
  if (q.length > 1 && OPEN.includes(first) && CLOSE.includes(last)) {
    q = q.slice(1, -1);
  } else {
    // Unpaired double quotes are never part of a word. A lone apostrophe may be ('Tis).
    q = q.replace(/^["“]+/, "").replace(/["”]+$/, "");
  }
  // 'line one' / 'line two'
  q = q.replace(/['"’”]\s*\/\s*['"‘“]/g, " / ");
  return q.trim();
}

export function parsePoems(input: string): ParseResult {
  const poems: Poem[] = [];
  const warnings: string[] = [];
  let current: Poem | null = null;
  let expectingPoet = false;

  const startPoem = (rawTitle: string) => {
    let title = unbold(rawTitle);
    let declared: number | null = null;
    const m = title.match(COUNT);
    if (m) {
      declared = Number(m[1]);
      title = title.replace(COUNT, "");
    }
    title = cleanQuote(title.trim());
    current = { id: "", title, poet: "", dates: "", quotes: [], declared };
    poems.push(current);
    expectingPoet = true;
  };

  const addQuote = (raw: string, lineNo: number) => {
    const text = cleanQuote(raw);
    if (!/[\p{L}\p{N}]/u.test(text)) return;
    if (!current) {
      warnings.push(`Line ${lineNo}: quote found before any poem title.`);
      return;
    }
    current.quotes.push({ id: "", poemId: "", text });
    expectingPoet = false;
  };

  input.split(/\r?\n/).forEach((rawLine, i) => {
    const line = rawLine.trim();
    if (!line || /^[-=_*]{3,}$/.test(line)) return;

    const numbered = line.match(NUMBERED);
    if (numbered) return startPoem(numbered[1]);

    const bold = /^(\*\*|__).+(\*\*|__)$/.test(line);
    const bullet = bold ? null : line.match(BULLET);
    if (bullet) return addQuote(bullet[1], i + 1);

    // A line ending in an item count, e.g. "Ozymandias (4)", starts a poem
    if (COUNT.test(unbold(line)) && !OPEN.includes(line.charAt(0))) return startPoem(line);

    if (current && expectingPoet && !OPEN.includes(line.charAt(0))) {
      const poetLine = unbold(line).replace(/^by\s+/i, "");
      const m = poetLine.match(/^(.*?)\s*\(([^()]*)\)$/);
      current.poet = (m ? m[1] : poetLine).trim();
      current.dates = m ? m[2].trim() : "";
      expectingPoet = false;
      return;
    }

    if (OPEN.includes(line.charAt(0))) return addQuote(line, i + 1);

    warnings.push(`Line ${i + 1} was skipped: “${line.slice(0, 50)}”`);
  });

  // Merge repeated poems, assign stable ids, drop duplicates
  const merged = new Map<string, Poem>();
  for (const p of poems) {
    if (!p.title) continue;
    const id = hash(`${p.title.toLowerCase()}|${p.poet.toLowerCase()}`);
    const existing = merged.get(id);
    if (existing) existing.quotes.push(...p.quotes);
    else merged.set(id, { ...p, id, quotes: [...p.quotes] });
  }

  const result: Poem[] = [];
  for (const p of merged.values()) {
    const seen = new Set<string>();
    p.quotes = p.quotes
      .map((q) => ({ ...q, poemId: p.id, id: `${p.id}-${hash(q.text.toLowerCase())}` }))
      .filter((q) => !seen.has(q.id) && !!seen.add(q.id));
    if (!p.quotes.length) {
      warnings.push(`“${p.title}” has no quotes and was left out.`);
      continue;
    }
    if (p.declared !== null && p.declared !== p.quotes.length) {
      warnings.push(`“${p.title}” says (${p.declared}) but ${p.quotes.length} quote(s) were found.`);
    }
    result.push(p);
  }

  return { poems: result, warnings };
}
