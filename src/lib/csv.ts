import { hash, type ParseResult, type Poem } from "./parser";
import { MAX_LEVEL, MASTERED_LEVEL, type Progress } from "./srs";

/** Columns of the anthology CSV. */
export interface CsvRow {
  quote: string;
  poem: string;
  cue: string;
  status: string;
}

const QUOTE_OPEN = `'"“`;
const QUOTE_CLOSE = `'"”`;

/** Strip CSV quoting artefacts and turn "/" line separators into real lines. */
export function cleanCsvQuote(raw: string): string {
  let q = raw.trim();
  q = q.replace(/\s*\/\s*/g, "\n");
  if (q.length > 1 && QUOTE_OPEN.includes(q[0]) && QUOTE_CLOSE.includes(q[q.length - 1])) {
    q = q.slice(1, -1);
  } else {
    q = q.replace(/^['"“]+/, "").replace(/['"”]+$/, "");
  }
  return q.trim();
}

/** Minimal RFC-4180-ish CSV parser: handles quoted fields, escaped quotes and commas. */
export function parseCsvText(text: string): CsvRow[] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === "," || c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (c === "\n" || c === "\r") {
        rows.push(row);
        row = [];
      }
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
  const idx = (name: string) => header.indexOf(name);
  const iQuote = idx("quote");
  const iPoem = idx("poem");
  const iCue = idx("explanation cue");
  const iStatus = idx("status");
  return rows
    .filter((r) => r.some((c) => c.trim() !== ""))
    .map((r) => ({
      quote: cleanCsvQuote(r[iQuote] ?? ""),
      poem: (r[iPoem] ?? "").trim(),
      cue: (r[iCue] ?? "").trim(),
      status: (r[iStatus] ?? "").trim(),
    }))
    .filter((r) => r.quote.length > 0 && r.poem.length > 0);
}

/** Parse CSV text into the app's poem/quote model. */
export function parseCsv(text: string): ParseResult {
  const rows = parseCsvText(text);
  const byTitle = new Map<string, Poem>();
  const warnings: string[] = [];
  for (const r of rows) {
    const id = hash(r.poem.toLowerCase());
    let poem = byTitle.get(id);
    if (!poem) {
      poem = { id, title: r.poem, poet: "", dates: "", quotes: [], declared: null };
      byTitle.set(id, poem);
    }
    poem.quotes.push({ id: `${id}-${hash(r.quote.toLowerCase())}`, poemId: id, text: r.quote, cue: r.cue });
  }
  return { poems: [...byTitle.values()], warnings };
}

/** Human-readable sync status for one quote, based on its SRS state. */
export function statusForQuote(progress: Progress, id: string): string {
  const c = progress.cards[id];
  if (!c) return "New";
  return c.level >= MASTERED_LEVEL ? "Mastered" : "Learning";
}

/** Read the Status column back into progress when importing. */
export function applyStatusToProgress(progress: Progress, rows: CsvRow[], quoteIds: Map<string, string>): Progress {
  const cards = { ...progress.cards };
  let changed = false;
  for (const r of rows) {
    const status = r.status.toLowerCase();
    if (!status) continue;
    const id = quoteIds.get(`${r.poem.toLowerCase()}|${r.quote.toLowerCase()}`);
    if (!id || cards[id]) continue;
    let level = 0;
    if (status.includes("master")) level = MASTERED_LEVEL;
    else if (status.includes("learn") || status.includes("seen") || /^\d+$/.test(status)) {
      level = /^\d+$/.test(status) ? Math.min(MAX_LEVEL, Math.max(1, Number(status))) : 1;
    }
    if (level > 0) {
      cards[id] = { level, due: 0, relearn: 0 };
      changed = true;
    }
  }
  return changed ? { ...progress, cards } : progress;
}

/** Escape a field for CSV output. */
function csvField(value: string): string {
  const v = value.replace(/\n/g, "/");
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Build a CSV with the user's progress written into the Status column. */
export function exportCsv(poems: Poem[], progress: Progress): string {
  const lines = ["Quote,Poem,First Word,Explanation Cue,Status"];
  for (const poem of poems) {
    for (const quote of poem.quotes) {
      const first = quote.text.split(/\s+/)[0] ?? "";
      lines.push(
        [csvField(quote.text), csvField(poem.title), csvField(first), csvField(quote.cue ?? ""), statusForQuote(progress, quote.id)].join(","),
      );
    }
  }
  return lines.join("\n");
}

/** Trigger a browser download of the exported CSV. */
export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
