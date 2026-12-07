import { isDeepStrictEqual } from "node:util";
import { stringify } from "smol-toml";

type Settings = Record<string, unknown>;

/** The lines of a TOML text, and where its first table starts: top-level keys sit above it. */
interface TopLevel {
  readonly lines: string[];
  head: number;
}

/**
 * `text` with its top-level keys moved from `before` to `next` line by line, so the comments and
 * tables around them stay; null where a change reaches a table or a value would span lines.
 */
export function editTopLevel(text: string, before: Settings, next: Settings): string | null {
  const lines = text.split("\n");
  const firstTable = lines.findIndex((line) => /^\s*\[/.test(line));
  const doc: TopLevel = { lines, head: firstTable === -1 ? lines.length : firstTable };
  const keys = new Set([...Object.keys(before), ...Object.keys(next)]);
  for (const key of keys) {
    if (isDeepStrictEqual(before[key], next[key])) continue;
    if (!setKey(doc, key, next[key])) return null;
  }
  return lines.join("\n");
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
