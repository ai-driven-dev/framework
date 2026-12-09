import type { KeyPath, Statement, TomlLayout, TomlTable } from "./toml-scan.js";

/** Where a key is written in a TOML text, or why it cannot be written there line by line. */
export type Placement =
  | { readonly kind: "at"; readonly statement: Statement }
  | {
      readonly kind: "into";
      readonly table: TomlTable;
      readonly after: number;
      readonly as: KeyPath;
    }
  | { readonly kind: "new-table"; readonly table: KeyPath }
  | { readonly kind: "refused"; readonly reason: string };

/** Where the key at `path` is, or goes when the text lacks it. */
export function placeKey(layout: TomlLayout, path: KeyPath): Placement {
  const listed = layout.tables.find((t) => t.listed && startsWith(path, t.path));
  if (listed !== undefined) return refusedIn(listed);
  const held = layout.statements.find((s) => samePath(s.path, path));
  if (held !== undefined) {
    return held.table.listed ? refusedIn(held.table) : { kind: "at", statement: held };
  }
  const parent = path.slice(0, -1);
  const table = layout.tables.find((t) => samePath(t.path, parent));
  if (table !== undefined) {
    return table.listed
      ? refusedIn(table)
      : { kind: "into", table, after: table.end, as: path.slice(-1) };
  }
  return besideDottedKeys(layout, path) ?? underItsSubtables(layout, parent);
}

/** Next to the dotted keys that already define the key's parent, written dotted as they are. */
function besideDottedKeys(layout: TomlLayout, path: KeyPath): Placement | null {
  const parent = path.slice(0, -1);
  const siblings = layout.statements.filter(
    (s) =>
      s.table.path.length <= parent.length &&
      s.path.length > parent.length &&
      startsWith(s.path, parent)
  );
  const last = siblings.at(-1);
  if (last === undefined) return null;
  if (last.table.listed) return refusedIn(last.table);
  return {
    kind: "into",
    table: last.table,
    after: last.end,
    as: path.slice(last.table.path.length),
  };
}

/** A parent only its subtables name may be declared after them; one written inline may not. */
function underItsSubtables(layout: TomlLayout, parent: KeyPath): Placement {
  const named = layout.tables.some((t) => startsWith(t.path, parent));
  if (named) return { kind: "new-table", table: parent };
  return {
    kind: "refused",
    reason: `${parent.join(".")} is written as an inline table, which is not edited line by line`,
  };
}

function refusedIn(table: TomlTable): Placement {
  return {
    kind: "refused",
    reason: `[[${table.path.join(".")}]] is a list of tables, which is not edited line by line`,
  };
}

function startsWith(path: KeyPath, prefix: KeyPath): boolean {
  return samePath(path.slice(0, prefix.length), prefix);
}

export function samePath(a: KeyPath, b: KeyPath): boolean {
  return a.length === b.length && a.every((part, i) => part === b[i]);
}

/**
 * Why the text is not edited line by line when a line names a key or table with an escape
 * sequence, which the layout does not read; null when none does.
 */
export function escapedNameRefusal(layout: TomlLayout, lines: readonly string[]): string | null {
  const read = (i: number) =>
    layout.tables.some((t) => t.header === i) ||
    layout.statements.some((s) => i >= s.start && i < s.end);
  const at = lines.findIndex((line, i) => !read(i) && namesWithEscape(line));
  if (at < 0) return null;
  return `line ${at + 1} names a key with an escape sequence, which is not edited line by line`;
}

function namesWithEscape(line: string): boolean {
  const name = /^\s*\[/.test(line) ? line : line.slice(0, Math.max(line.indexOf("="), 0));
  return /["'][^"']*\\/.test(name);
}
