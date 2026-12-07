import { invalidJsonReason } from "./describe-error.js";
import { FileHash } from "./file-hash.js";
import { tryParseJson } from "./reading/json-file.js";
import { stripJsonComments } from "./reading/jsonc.js";
import { asPlainObject } from "./reading/plain-object.js";
import { JsonParseError } from "./shared.error.js";

export type MergeStrategy = "none" | "framework-prime" | "user-prime";

export interface MergeFileEntry {
  readonly relativePath: string;
  readonly sectionKey: string | null;
  readonly entries: Readonly<Record<string, FileHash>>;
}

export type MergeEntriesRead =
  | { readonly ok: true; readonly entries: Record<string, FileHash> }
  | { readonly ok: false; readonly reason: string };

/** An unreadable file is not an empty one: the reason comes back instead of an empty map. */
export function readMergeEntries(jsonContent: string, sectionKey: string | null): MergeEntriesRead {
  const parsed = tryParseJson(stripJsonComments(jsonContent));
  if (!parsed.ok) {
    return { ok: false, reason: invalidJsonReason(parsed.error) };
  }
  const root = asPlainObject(parsed.value);
  if (root === null) return { ok: true, entries: {} };
  const container = asPlainObject(sectionKey === null ? root : root[sectionKey]);
  return { ok: true, entries: container === null ? {} : hashJsonEntries(container) };
}

export function extractMergeEntries(
  jsonContent: string,
  sectionKey: string | null,
  path: string
): Record<string, FileHash> {
  const read = readMergeEntries(jsonContent, sectionKey);
  if (!read.ok) throw new JsonParseError(path, read.reason);
  return read.entries;
}

/** Only the keys `bundled` provides: a key the user added to the merged file stays theirs. */
export function extractBundledMergeEntries(
  merged: string,
  bundled: string,
  at: { sectionKey: string | null; path: string }
): Record<string, FileHash> {
  const { sectionKey, path } = at;
  const provided = extractMergeEntries(bundled, sectionKey, path);
  return Object.fromEntries(
    Object.entries(extractMergeEntries(merged, sectionKey, path)).filter(([key]) => key in provided)
  );
}

export function hashJsonEntries(entries: Record<string, unknown>): Record<string, FileHash> {
  const result: Record<string, FileHash> = {};
  for (const [key, value] of Object.entries(entries)) {
    result[key] = FileHash.of(JSON.stringify(value));
  }
  return result;
}

export function isMergeContentEmpty(content: string, sectionKey: string | null): boolean {
  // biome-ignore lint/plugin: content that does not parse is not empty, so the file is kept
  try {
    const parsed = asPlainObject(JSON.parse(content));
    // Limit: a root that is not an object is never empty, not even `[]`; none is seen.
    if (parsed === null) return false;
    if (sectionKey === null) return Object.keys(parsed).length === 0;
    const otherKeys = Object.keys(parsed).filter((k) => k !== sectionKey);
    if (otherKeys.length > 0) return false;
    const section = parsed[sectionKey];
    return !section || Object.keys(section).length === 0;
  } catch {
    return false;
  }
}

/**
 * `incoming` merged into `existing` (null for no file): on a conflict the side `strategy` names
 * wins. Limit: a root that is not an object merges as an empty one; no such file has been seen.
 */
export function mergeJson(
  existing: string | null,
  incoming: string,
  { strategy, path }: { strategy: MergeStrategy; path: string }
): string {
  const current = existing === null ? {} : (asPlainObject(parseJsonFile(existing, path)) ?? {});
  const added = asPlainObject(JSON.parse(stripJsonComments(incoming))) ?? {};
  return JSON.stringify(deepMerge(current, added, strategy !== "user-prime"), null, 2);
}

/** Comments allowed, as in the settings files people edit; a file that does not parse is refused by name. */
export function parseJsonFile(content: string, path: string): unknown {
  const parsed = tryParseJson(stripJsonComments(content));
  if (!parsed.ok) throw new JsonParseError(path, invalidJsonReason(parsed.error));
  return parsed.value;
}

const PROTOTYPE_POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function deepMerge(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  incomingWins: boolean
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...existing };
  for (const [key, value] of Object.entries(incoming)) {
    if (PROTOTYPE_POLLUTION_KEYS.has(key)) continue;
    result[key] = Object.hasOwn(result, key) ? mergeValue(result[key], value, incomingWins) : value;
  }
  return result;
}

/** Arrays keep the file's order and gain what it lacks, so a merge that adds nothing changes nothing. */
function mergeValue(existing: unknown, value: unknown, incomingWins: boolean): unknown {
  if (Array.isArray(value) && Array.isArray(existing)) {
    // A JSON-serialized key, so objects deduplicate as well as primitives.
    const combined = [...existing, ...value];
    return [...new Map(combined.map((v) => [JSON.stringify(v), v])).values()];
  }
  if (isPlainObject(value) && isPlainObject(existing)) {
    return deepMerge(existing, value, incomingWins);
  }
  return incomingWins ? value : existing;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return asPlainObject(value) !== null;
}
