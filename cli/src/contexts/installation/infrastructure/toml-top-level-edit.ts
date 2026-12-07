import { isDeepStrictEqual } from "node:util";
import { parse, stringify } from "smol-toml";
import { errorMessage } from "../../../shared/domain/describe-error.js";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { ConfigRead } from "../ports/file-merger.js";

type Settings = Record<string, unknown>;

/** The lines of a TOML text, and where its first table starts: top-level keys sit above it. */
interface TopLevel {
  readonly lines: string[];
  head: number;
}

/**
 * `text` with its top-level keys moved from `before` to `next` line by line, and each table it
 * lacks appended, so the comments and tables around them stay; null where a change reaches a
 * key inside a table the text holds or a value would span lines.
 */
export function editTopLevel(text: string, before: Settings, next: Settings): string | null {
  const lines = text.split("\n");
  const firstTable = lines.findIndex((line) => /^\s*\[/.test(line));
  const doc: TopLevel = { lines, head: firstTable === -1 ? lines.length : firstTable };
  return moveKeys(doc, { path: [], before, next }) ? lines.join("\n") : null;
}

function moveKeys(
  doc: TopLevel,
  { path, before, next }: { path: readonly string[]; before: Settings; next: Settings }
): boolean {
  for (const key of new Set([...Object.keys(before), ...Object.keys(next)])) {
    if (isDeepStrictEqual(before[key], next[key])) continue;
    if (!moveKey(doc, { path: [...path, key], was: before[key], value: next[key] })) return false;
  }
  return true;
}

function moveKey(
  doc: TopLevel,
  { path, was, value }: { path: readonly string[]; was: unknown; value: unknown }
): boolean {
  const table = asPlainObject(value);
  if (was === undefined && table !== null) return appendTable(doc, path, table);
  const held = asPlainObject(was);
  if (held !== null && table !== null) return moveKeys(doc, { path, before: held, next: table });
  const [key, ...inside] = path;
  return key !== undefined && inside.length === 0 && setKey(doc, key, value);
}

function setKey(doc: TopLevel, key: string, value: unknown): boolean {
  const at = doc.lines.slice(0, doc.head).findIndex((line) => assigns(line, key));
  if (value === undefined) return at !== -1 && removeLine(doc, at);
  const line = stringify({ [key]: value }).trimEnd();
  if (line.includes("\n")) return false;
  if (at === -1) insertLine(doc, line);
  else doc.lines[at] = line;
  return true;
}

function assigns(line: string, key: string): boolean {
  const name = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^\\s*(?:${name}|"${name}"|'${name}')\\s*=`).test(line);
}

function removeLine(doc: TopLevel, at: number): true {
  doc.lines.splice(at, 1);
  doc.head--;
  return true;
}

/** After the last top-level line that holds something, so a blank line before a table stays. */
function insertLine(doc: TopLevel, line: string): void {
  let at = doc.head;
  while (at > 0 && (doc.lines[at - 1] ?? "").trim() === "") at--;
  doc.lines.splice(at, 0, line);
  doc.head++;
}

/** At the end, after a blank line: a table may follow anything a TOML text holds. */
function appendTable(doc: TopLevel, path: readonly string[], table: Settings): true {
  const nested = path.reduceRight<Settings>((inner, key) => ({ [key]: inner }), table);
  const end = doc.lines.at(-1) === "" ? doc.lines.length - 1 : doc.lines.length;
  doc.lines.splice(end, 0, "", ...stringify(nested).trimEnd().split("\n"));
  return true;
}

/** The TOML text as the JSON it means, or the parser's reason it is not TOML. */
export function readToml(content: string): ConfigRead {
  try {
    return { ok: true, json: JSON.stringify(parse(content)) };
  } catch (error) {
    return { ok: false, reason: `not valid TOML (${errorMessage(error)})` };
  }
}
