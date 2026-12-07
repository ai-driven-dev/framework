import { isDeepStrictEqual } from "node:util";
import { parse, stringify } from "smol-toml";
import { errorMessage } from "../../../shared/domain/describe-error.js";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { Logger } from "../../../shared/ports/logger.js";
import { type Statement, scanToml, type TomlTable } from "../domain/merged-files/toml-scan.js";
import type { ConfigRead } from "../ports/file-merger.js";

type Settings = Record<string, unknown>;

/** The lines of a TOML text being edited, and the line ending it was written with. */
interface Doc {
  lines: string[];
  readonly eol: string;
}

/**
 * `text` with its keys moved from `before` to `next` line by line, inside the table that holds
 * each, and a table it lacks appended, so the comments around them stay; null where a change
 * reaches what it does not edit, a list of tables or a dotted key.
 */
export function editToml(text: string, before: Settings, next: Settings): string | null {
  const doc: Doc = { lines: text.split(/\r?\n/), eol: text.includes("\r\n") ? "\r\n" : "\n" };
  return moveKeys(doc, { path: [], before, next }) ? doc.lines.join(doc.eol) : null;
}

/** Untouched when it already holds `next`, else edited line by line; told when it cannot be. */
export function tomlOver(
  { path, current, next }: { path: string; current: string; next: Settings },
  logger: Pick<Logger, "warn">
): string {
  const before = settingsOf(current);
  if (isDeepStrictEqual(before, next)) return current;
  const edited = before === null ? null : editToml(current, before, next);
  if (edited !== null && isDeepStrictEqual(settingsOf(edited), next)) return edited;
  logger.warn(
    `Rewrote ${path} whole, without its comments: a list of tables is not edited line by line.`
  );
  return stringify(next);
}

/** What the text means, null when it is not TOML. */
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
  { path, before, next }: { path: readonly string[]; before: Settings; next: Settings }
): boolean {
  for (const key of new Set([...Object.keys(before), ...Object.keys(next)])) {
    if (isDeepStrictEqual(before[key], next[key])) continue;
    if (!moveKey(doc, { path: [...path, key], was: before[key], value: next[key] })) return false;
  }
  return true;
}

function moveKey(
  doc: Doc,
  { path, was, value }: { path: readonly string[]; was: unknown; value: unknown }
): boolean {
  const table = asPlainObject(value);
  const held = asPlainObject(was);
  if (held !== null && table !== null) return moveKeys(doc, { path, before: held, next: table });
  if (held !== null && value === undefined) return removeTable(doc, path);
  if (was === undefined && table !== null) return appendTable(doc, path, table);
  return setKey(doc, path, value);
}

function setKey(doc: Doc, path: readonly string[], value: unknown): boolean {
  const key = path.at(-1);
  const scan = scanToml(doc.lines);
  const table = scan?.tables.find((t) => t.name === path.slice(0, -1).join("."));
  if (key === undefined || scan === null || table === undefined) return false;
  const held = scan.statements.find((s) => s.table === table.name && s.key === key);
  if (value === undefined) return held !== undefined && replace(doc, held, []);
  const rendered = stringify({ [key]: value })
    .trimEnd()
    .split("\n");
  if (rendered.some((line) => /^\s*\[/.test(line))) return false;
  return held === undefined ? insertInto(doc, table, rendered) : replace(doc, held, rendered);
}

function replace(doc: Doc, { start, end }: Statement, rendered: readonly string[]): true {
  doc.lines.splice(start, end - start, ...rendered);
  return true;
}

/** After the last line of the table that holds something, so blank lines before the next stay. */
function insertInto(doc: Doc, table: TomlTable, rendered: readonly string[]): true {
  let at = table.end;
  while (at > table.header + 1 && (doc.lines[at - 1] ?? "").trim() === "") at--;
  doc.lines.splice(at, 0, ...rendered);
  return true;
}

/** The table, and every table under it, from its header to the next table's. */
function removeTable(doc: Doc, path: readonly string[]): boolean {
  const name = path.join(".");
  const owned = (scanToml(doc.lines)?.tables ?? [])
    .filter((t) => t.header >= 0 && (t.name === name || t.name.startsWith(`${name}.`)))
    .reverse();
  for (const table of owned) doc.lines.splice(table.header, table.end - table.header);
  return owned.length > 0;
}

/** At the end, after a blank line: a table may follow anything a TOML text holds. */
function appendTable(doc: Doc, path: readonly string[], table: Settings): true {
  const nested = path.reduceRight<Settings>((inner, key) => ({ [key]: inner }), table);
  const end = doc.lines.at(-1) === "" ? doc.lines.length - 1 : doc.lines.length;
  doc.lines.splice(end, 0, "", ...stringify(nested).trimEnd().split("\n"));
  return true;
}
