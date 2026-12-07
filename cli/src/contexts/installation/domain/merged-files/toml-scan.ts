/** A table of a TOML text: its dotted name, its header line (-1 for the root), where it ends. */
export interface TomlTable {
  readonly name: string;
  readonly header: number;
  readonly end: number;
}

/** A key assigned in a table, over the lines from `start` up to `end`, its value included. */
export interface Statement {
  readonly table: string;
  readonly key: string;
  readonly start: number;
  readonly end: number;
}

interface Layout {
  readonly tables: TomlTable[];
  readonly statements: Statement[];
}

/** The strings and brackets a value has open at the end of a line. */
interface Open {
  readonly quote: string | null;
  readonly depth: number;
}

const HEADER = /^\s*\[\s*([^[\]]+?)\s*\]\s*(?:#.*)?$/;
const KEY = /^\s*([A-Za-z0-9_-]+|"[^"\\]*"|'[^']*')\s*=/;
const SIGNIFICANT = /"""|'''|"|'|#|[[{\]}]/g;

/**
 * Where each table and key of a TOML text lies, a value spanning lines read as one. Null for a
 * list of tables, which this does not lay out.
 */
export function scanToml(lines: readonly string[]): Layout | null {
  const last = lines.at(-1) === "" ? lines.length - 1 : lines.length;
  const layout: Layout = { tables: [], statements: [] };
  let open = { name: "", header: -1 };
  for (let i = 0; i < last; ) {
    const line = lines[i] ?? "";
    if (/^\s*\[\[/.test(line)) return null;
    const header = HEADER.exec(line);
    if (header === null) {
      i = readStatement(lines, i, { table: open.name, layout });
      continue;
    }
    layout.tables.push({ ...open, end: i });
    open = { name: tableName(header[1] ?? ""), header: i };
    i++;
  }
  layout.tables.push({ ...open, end: last });
  return layout;
}

/** The line after the statement at `start`, recorded when the line assigns a key. */
function readStatement(
  lines: readonly string[],
  start: number,
  { table, layout }: { table: string; layout: Layout }
): number {
  const key = KEY.exec(lines[start] ?? "");
  if (key === null) return start + 1;
  const end = valueEnd(lines, start, key[0].length);
  layout.statements.push({ table, key: unquoted(key[1] ?? ""), start, end });
  return end;
}

function tableName(raw: string): string {
  return raw
    .split(".")
    .map((part) => unquoted(part.trim()))
    .join(".");
}

function unquoted(name: string): string {
  return /^(["']).*\1$/.test(name) ? name.slice(1, -1) : name;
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
