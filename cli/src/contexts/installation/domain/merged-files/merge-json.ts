import type { FileHash } from "../../../../shared/domain/file-hash.js";
import {
  hashJsonEntries,
  itemKey,
  keepsPersonsValues,
  type MergeStrategy,
  parseJsonFile,
} from "../../../../shared/domain/merge.js";
import { stripJsonComments } from "../../../../shared/domain/reading/jsonc.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { driftOf } from "../drift.js";

/**
 * `incoming` merged into `existing` (null for no file): on a conflict the side `strategy` names
 * wins. A list merges with a list. Limit: any other root merges as an empty object; none is seen.
 */
export function mergeJson(
  existing: string | null,
  incoming: string,
  at: { strategy: MergeStrategy; path: string; recorded: Readonly<Record<string, FileHash>> }
): string {
  const current: unknown = existing === null ? undefined : parseJsonFile(existing, at.path);
  const added: unknown = JSON.parse(stripJsonComments(incoming));
  const incomingWins = !keepsPersonsValues(at.strategy);
  if (Array.isArray(added)) {
    const kept = withoutRetractedItems(current, added, at.recorded);
    return JSON.stringify(mergeValue(kept, added, incomingWins), null, 2);
  }
  const shipped = asPlainObject(added) ?? {};
  const held = withShippedValuesMoved(asPlainObject(current) ?? {}, shipped, at.recorded);
  return JSON.stringify(deepMerge(held, shipped, incomingWins), null, 2);
}

/**
 * A key still holding what aidd wrote is aidd's: it takes the new shipped value, or goes when
 * aidd ships it no more. A key the person changed, or one aidd never recorded, stays as it is.
 */
function withShippedValuesMoved(
  held: Record<string, unknown>,
  shipped: Record<string, unknown>,
  recorded: Readonly<Record<string, FileHash>>
): Record<string, unknown> {
  const result = { ...held };
  for (const [key, hash] of Object.entries(hashJsonEntries(held))) {
    if (!isAiddValue(recorded[key], hash)) continue;
    if (key in shipped) result[key] = shipped[key];
    else delete result[key];
  }
  return result;
}

/** An item aidd wrote and no longer ships leaves the list; every other item stays. */
function withoutRetractedItems(
  current: unknown,
  shipped: readonly unknown[],
  recorded: Readonly<Record<string, FileHash>>
): unknown {
  if (!Array.isArray(current)) return current ?? [];
  const still = new Set(shipped.map(itemKey));
  return current.filter((item) => !(itemKey(item) in recorded) || still.has(itemKey(item)));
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

/** Whether the value on disk is still the one aidd recorded writing. */
export function isAiddValue(recorded: FileHash | undefined, onDisk: FileHash): boolean {
  return recorded !== undefined && driftOf(recorded.value, onDisk) === "ok";
}
