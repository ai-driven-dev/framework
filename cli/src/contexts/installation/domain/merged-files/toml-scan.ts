/** The segments of a TOML key or table name, each unquoted. */
export type KeyPath = readonly string[];

/** A table of a TOML text: its header line (-1 for the root), where it ends, and if it is listed. */
export interface TomlTable {
  readonly path: KeyPath;
  readonly header: number;
  readonly end: number;
  /** A `[[name]]` entry of a list of tables. */
  readonly listed: boolean;
}

/** A key assigned in a table, over the lines from `start` up to `end`, its value included. */
export interface Statement {
  /** The key's whole path: its table's, then its own segments, dotted ones included. */
  readonly path: KeyPath;
  readonly table: TomlTable;
  readonly start: number;
  readonly end: number;
}

export interface TomlLayout {
  readonly tables: readonly TomlTable[];
  readonly statements: readonly Statement[];
}

/** The strings and brackets a value has open at the end of a line. */
interface Open {
  readonly quote: string | null;
  readonly depth: number;
}

const SEGMENT = String.raw`(?:[A-Za-z0-9_-]+|"[^"\\]*"|'[^']*')`;
const DOTTED = String.raw`${SEGMENT}(?:\s*\.\s*${SEGMENT})*`;
const HEADER = new RegExp(String.raw`^\s*(\[\[?)\s*(${DOTTED})\s*\]\]?\s*(?:#.*)?$`);
const KEY = new RegExp(String.raw`^\s*(${DOTTED})\s*=`);
const SIGNIFICANT = /"""|'''|"|'|#|[[{\]}]/g;

/** Where each table and key of a TOML text lies, a value spanning lines read as one. */
export function scanToml(lines: readonly string[]): TomlLayout {
  const last = lines.at(-1) === "" ? lines.length - 1 : lines.length;
  const tables: TomlTable[] = [];
  const found: { path: KeyPath; start: number; end: number; header: number }[] = [];
  let open: Omit<TomlTable, "end"> = { path: [], header: -1, listed: false };
  for (let i = 0; i < last; ) {
    const header = HEADER.exec(lines[i] ?? "");
    if (header === null) {
      const { path, header: at } = open;
      const start = i;
      i = readStatement(lines, i, (key, end) =>
        found.push({ path: [...path, ...key], start, end, header: at })
      );
      continue;
    }
    tables.push({ ...open, end: i });
    open = { path: segmentsOf(header[2] ?? ""), header: i, listed: header[1] === "[[" };
    i++;
  }
  tables.push({ ...open, end: last });
  const statements = found.flatMap(({ header, ...at }) => {
    const table = tables.find((t) => t.header === header);
    return table === undefined ? [] : [{ ...at, table }];
  });
  return { tables, statements };
}

/** The line after the statement at `start`, reported when the line assigns a key. */
function readStatement(
  lines: readonly string[],
  start: number,
  found: (path: KeyPath, end: number) => void
): number {
  const key = KEY.exec(lines[start] ?? "");
  if (key === null) return start + 1;
  const end = valueEnd(lines, start, key[0].length);
  found(segmentsOf(key[1] ?? ""), end);
  return end;
}

export function segmentsOf(dotted: string): KeyPath {
  return [...dotted.matchAll(new RegExp(SEGMENT, "g"))].map(([part]) =>
    /^(["']).*\1$/.test(part) ? part.slice(1, -1) : part
  );
}

function valueEnd(lines: readonly string[], start: number, column: number): number {
  let open: Open = { quote: null, depth: 0 };
  for (let i = start; i < lines.length; i++) {
    open = scanLine(lines[i] ?? "", i === start ? column : 0, open);
    if (open.quote === null && open.depth === 0) return i + 1;
  }
  return lines.length;
}

/** A comment ends the line; a one-quote string left open there is the line's own error. */
function scanLine(line: string, from: number, open: Open): Open {
  let at: number | null = from;
  let state = open;
  while (at !== null) [at, state] = step(line, at, state);
  return state;
}

/** Past the next string or bracket: null once the line has nothing more that counts. */
function step(line: string, from: number, { quote, depth }: Open): [number | null, Open] {
  if (quote !== null) {
    const end = closeOf(line, from, quote);
    if (end >= 0) return [end, { quote: null, depth }];
    return [null, { quote: quote.length === 3 ? quote : null, depth }];
  }
  SIGNIFICANT.lastIndex = from;
  const token = SIGNIFICANT.exec(line);
  if (token === null || token[0] === "#") return [null, { quote: null, depth }];
  const next = token.index + token[0].length;
  return [next, opened(token[0], depth)];
}

function opened(token: string, depth: number): Open {
  if ("[{".includes(token)) return { quote: null, depth: depth + 1 };
  if ("]}".includes(token)) return { quote: null, depth: depth - 1 };
  return { quote: token, depth };
}

/** Just past the quote that closes the string, -1 when the line ends inside it. */
function closeOf(line: string, from: number, quote: string): number {
  for (let i = from; i < line.length; i++) {
    if (quote.startsWith('"') && line[i] === "\\") i++;
    else if (line.startsWith(quote, i)) return i + quote.length;
  }
  return -1;
}
