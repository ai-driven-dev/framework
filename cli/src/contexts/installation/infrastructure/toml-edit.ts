import { isDeepStrictEqual } from "node:util";
import { parse, stringify } from "smol-toml";
import { errorMessage } from "../../../shared/domain/describe-error.js";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { Logger } from "../../../shared/ports/logger.js";
import { escapedNameRefusal, placeKey } from "../domain/merged-files/toml-placement.js";
import {
  type KeyPath,
  type Statement,
  scanToml,
  type TomlTable,
} from "../domain/merged-files/toml-scan.js";
import type { ConfigRead } from "../ports/file-merger.js";

type Settings = Record<string, unknown>;

/** The lines of a TOML text being edited, and the line ending it was written with. */
interface Doc {
  lines: string[];
  readonly eol: string;
}

/** The edited text, or why it could not be edited line by line. */
export type TomlEdit = { readonly text: string } | { readonly reason: string };

/** A step of the edit: done, or refused with its reason. */
type Step = string | null;

/**
 * `text` with its keys moved from `before` to `next` line by line, inside the table that holds
 * each, and a table it lacks appended, so the comments around them stay.
 */
export function editToml(text: string, before: Settings, next: Settings): TomlEdit {
  const doc: Doc = { lines: text.split(/\r?\n/), eol: text.includes("\r\n") ? "\r\n" : "\n" };
  const refused =
    escapedNameRefusal(scanToml(doc.lines), doc.lines) ?? moveKeys(doc, { path: [], before, next });
  return refused === null ? { text: doc.lines.join(doc.eol) } : { reason: refused };
}

/** Untouched when it already holds `next`, else edited line by line; told when it cannot be. */
export function tomlOver(
  { path, current, next }: { path: string; current: string; next: Settings },
  logger: Pick<Logger, "warn">
): string {
  const before = settingsOf(current);
  if (isDeepStrictEqual(before, next)) return current;
  const edit = before === null ? { reason: "it is not TOML" } : editToml(current, before, next);
  if ("text" in edit && isDeepStrictEqual(settingsOf(edit.text), next)) return edit.text;
  const reason =
    "reason" in edit
      ? edit.reason
      : "the line-by-line edit did not read back as the settings meant";
  logger.warn(`Rewrote ${path} whole, without its comments: ${reason}.`);
  return stringify(next);
}

/** What the text means, null when it is not TOML. `read.json` is aidd's own serialization of what the parser read, never a person's text. */
function settingsOf(text: string): Settings | null {
  const read = readToml(text);
  return read.ok ? (asPlainObject(JSON.parse(read.json)) ?? {}) : null;
}

/** The TOML text as the JSON it means, or the parser's reason it is not TOML. */
export function readToml(content: string): ConfigRead {
  try {
    return { ok: true, json: JSON.stringify(parse(content)) };
  } catch (error) {
    return { ok: false, reason: `not valid TOML (${errorMessage(error)})` };
  }
}

function moveKeys(
  doc: Doc,
  { path, before, next }: { path: KeyPath; before: Settings; next: Settings }
): Step {
  for (const key of new Set([...Object.keys(before), ...Object.keys(next)])) {
    if (isDeepStrictEqual(before[key], next[key])) continue;
    const refused = moveKey(doc, { path: [...path, key], was: before[key], value: next[key] });
    if (refused !== null) return refused;
  }
  return null;
}

function moveKey(
  doc: Doc,
  { path, was, value }: { path: KeyPath; was: unknown; value: unknown }
): Step {
  const table = asPlainObject(value);
  const held = asPlainObject(was);
  if (held !== null && table !== null) return moveKeys(doc, { path, before: held, next: table });
  if (held !== null && value === undefined) return removeTable(doc, path);
  if (was === undefined && table !== null) return appendTable(doc, path, table);
  return setKey(doc, path, value);
}

function setKey(doc: Doc, path: KeyPath, value: unknown): Step {
  const place = placeKey(scanToml(doc.lines), path);
  switch (place.kind) {
    case "refused":
      return place.reason;
    case "new-table":
      return value === undefined
        ? null
        : appendTable(doc, place.table, { [path.at(-1) ?? ""]: value });
    case "at":
      return rewriteAt(doc, place.statement, value);
    case "into":
      return value === undefined ? null : insertInto(doc, place, value);
  }
}

function rewriteAt(doc: Doc, statement: Statement, value: unknown): Step {
  if (value === undefined) return splice(doc, statement, []);
  const lines = rendered(statement.path.slice(statement.table.path.length), value);
  return lines === null ? holdsATable(statement.path) : splice(doc, statement, lines);
}

/** After the last line of the table that holds something, so blank lines before the next stay. */
function insertInto(
  doc: Doc,
  { table, after, as }: { table: TomlTable; after: number; as: KeyPath },
  value: unknown
): Step {
  const lines = rendered(as, value);
  if (lines === null) return holdsATable([...table.path, ...as]);
  let at = after;
  while (at > table.header + 1 && (doc.lines[at - 1] ?? "").trim() === "") at--;
  doc.lines.splice(at, 0, ...lines);
  return null;
}

function holdsATable(path: KeyPath): string {
  return `${path.join(".")} holds a table inside a value, which is not edited line by line`;
}

/** `key = value` lines, the key written dotted from the table it sits in; null for a table value. */
function rendered(key: KeyPath, value: unknown): string[] | null {
  const lines = stringify({ value }).trimEnd().split("\n");
  if (lines.some((line) => /^\s*\[/.test(line))) return null;
  const name = key.map((part) => (/^[A-Za-z0-9_-]+$/.test(part) ? part : JSON.stringify(part)));
  lines[0] = (lines[0] ?? "").replace(/^value/, name.join("."));
  return lines;
}

function splice(
  doc: Doc,
  { start, end }: { start: number; end: number },
  lines: readonly string[]
): null {
  doc.lines.splice(start, end - start, ...lines);
  return null;
}

/** The table, every table under it and every dotted key in it, from its header to the next. */
function removeTable(doc: Doc, path: KeyPath): Step {
  const layout = scanToml(doc.lines);
  const under = (p: KeyPath) => path.every((part, i) => part === p[i]);
  const owned = [
    ...layout.tables
      .filter((t) => t.header >= 0 && under(t.path))
      .map((t) => ({ start: t.header, end: t.end })),
    ...layout.statements.filter(
      (s) => s.path.length > path.length && under(s.path) && !under(s.table.path)
    ),
  ].sort((a, b) => b.start - a.start);
  if (owned.length === 0)
    return `${path.join(".")} is written as an inline table, which is not edited line by line`;
  for (const range of owned) splice(doc, range, []);
  return null;
}

/** At the end, after a blank line: a table may follow anything a TOML text holds. */
function appendTable(doc: Doc, path: KeyPath, table: Settings): null {
  const nested = path.reduceRight<Settings>((inner, key) => ({ [key]: inner }), table);
  const end = doc.lines.at(-1) === "" ? doc.lines.length - 1 : doc.lines.length;
  doc.lines.splice(end, 0, "", ...stringify(nested).trimEnd().split("\n"));
  return null;
}
