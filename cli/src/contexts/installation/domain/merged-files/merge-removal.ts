import type { FileHash } from "../../../../shared/domain/file-hash.js";
import { hashJsonEntries, itemKey, parseJsonFile } from "../../../../shared/domain/merge.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { isAiddValue } from "./merge-json.js";

/** A file read from `path`, named when its content is refused. */
export interface JsonFile {
  readonly path: string;
  readonly content: string;
}

export function removeEntriesFromJson(
  file: JsonFile,
  sectionKey: string | null,
  keysToRemove: string[]
): string {
  return editSection(file, sectionKey, (container) => deleteKeys(container, keysToRemove));
}

/**
 * What an install wrote, taken out: a key or list item still holding the value recorded for it
 * goes, and of every other key only what `bundled` ships, so the person's part stays.
 */
export function removeInstalled(
  file: JsonFile,
  sectionKey: string | null,
  { recorded, bundled }: { recorded: Readonly<Record<string, FileHash>>; bundled: string | null }
): string {
  const value = parseJsonFile(file.content, file.path);
  if (sectionKey === null && Array.isArray(value)) {
    return JSON.stringify(
      value.filter((item) => !(itemKey(item) in recorded)),
      null,
      2
    );
  }
  const shipped = shippedSection(bundled, sectionKey);
  return editSection(file, sectionKey, (container) => {
    if (container === null) return;
    for (const [key, hash] of Object.entries(hashJsonEntries(container))) {
      if (isAiddValue(recorded[key], hash)) delete container[key];
    }
    subtractObject(container, shipped);
  });
}

/**
 * The inverse of merging `bundle` in: only what the bundle ships is taken out. A user's array
 * entry, nested key or changed scalar stays, and a key left empty goes.
 */
export function removeBundledFromJson(
  file: JsonFile,
  sectionKey: string | null,
  bundle: string
): string {
  const shipped = shippedSection(bundle, sectionKey);
  return editSection(file, sectionKey, (container) => {
    if (container !== null) subtractObject(container, shipped);
  });
}

function shippedSection(bundle: string | null, sectionKey: string | null): Record<string, unknown> {
  const root = asPlainObject(bundle === null ? null : JSON.parse(bundle)) ?? {};
  return asPlainObject(sectionKey === null ? root : root[sectionKey]) ?? {};
}

function editSection(
  file: JsonFile,
  sectionKey: string | null,
  edit: (container: Record<string, unknown> | null) => void
): string {
  const value = parseJsonFile(file.content, file.path);
  const parsed = asPlainObject(value);
  // A root that is not an object holds none of the keys we track: it is written back as it is.
  if (parsed === null) return JSON.stringify(value, null, 2);
  if (sectionKey === null) {
    edit(parsed);
    return JSON.stringify(parsed, null, 2);
  }
  const section = parsed[sectionKey] ?? {};
  edit(asPlainObject(section));
  // An emptied section vanishes, not `{}`: a shared settings file comes back byte-identical.
  if (Object.keys(section).length === 0) delete parsed[sectionKey];
  return JSON.stringify(parsed, null, 2);
}

function deleteKeys(container: Record<string, unknown> | null, keys: readonly string[]): void {
  if (container === null) return;
  for (const key of keys) delete container[key];
}

function subtractObject(target: Record<string, unknown>, shipped: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(shipped)) {
    if (!(key in target)) continue;
    const left = subtractValue(target[key], value);
    if (left === undefined) delete target[key];
    else target[key] = left;
  }
}

/** What stays of `existing` once `shipped` is out; undefined when nothing does. */
function subtractValue(existing: unknown, shipped: unknown): unknown {
  if (Array.isArray(existing) && Array.isArray(shipped)) return subtractArray(existing, shipped);
  const existingObject = asPlainObject(existing);
  const shippedObject = asPlainObject(shipped);
  if (existingObject !== null && shippedObject !== null) {
    subtractObject(existingObject, shippedObject);
    return Object.keys(existingObject).length === 0 ? undefined : existingObject;
  }
  return JSON.stringify(existing) === JSON.stringify(shipped) ? undefined : existing;
}

function subtractArray(existing: readonly unknown[], shipped: readonly unknown[]): unknown {
  const shippedKeys = new Set(shipped.map((v) => JSON.stringify(v)));
  const left = existing.filter((v) => !shippedKeys.has(JSON.stringify(v)));
  return left.length === 0 ? undefined : left;
}
