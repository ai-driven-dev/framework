import { applyEdits, modify, parse } from "jsonc-parser";
import { canonicalJson } from "../../../shared/domain/reading/canonical-json.js";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { JsonWriter } from "../domain/formats/json-writer.js";

type Path = (string | number)[];

/** One change to the text: a value set at a path, or an item inserted into a list. */
interface Edit {
  readonly path: Path;
  readonly value: unknown;
  readonly insert?: true;
}

const FORMAT = { formattingOptions: { tabSize: 2, insertSpaces: true } };

// Twin of the installation settings editor: sharing it would force a port into `shared`.
export class JsoncWriter implements JsonWriter {
  // Limit: `current` is already parsed as JSON; blank or malformed text never arrives.
  rewrite(current: string, next: unknown): string {
    const before: unknown = parse(current, [], { allowTrailingComma: true });
    if (
      Array.isArray(before) !== Array.isArray(next) ||
      (!Array.isArray(before) && !asPlainObject(before))
    ) {
      return JSON.stringify(next, null, 2);
    }
    const edits =
      Array.isArray(before) && Array.isArray(next)
        ? itemEdits(before, next)
        : differences(asPlainObject(before) ?? {}, asPlainObject(next) ?? {}, []);
    let text = current;
    for (const { path, value, insert } of edits) {
      text = applyEdits(text, modify(text, path, value, { ...FORMAT, isArrayInsertion: insert }));
    }
    return text;
  }
}

/** A list edited item by item, an item known by what it holds: the person's keep their place. */
function itemEdits(before: readonly unknown[], next: readonly unknown[]): Edit[] {
  const kept = new Set(next.map(canonicalJson));
  const had = new Set(before.map(canonicalJson));
  const removed = before
    .flatMap((item, index): Edit[] =>
      kept.has(canonicalJson(item)) ? [] : [{ path: [index], value: undefined }]
    )
    .reverse();
  let length = before.length - removed.length;
  const added = next
    .filter((item) => !had.has(canonicalJson(item)))
    .map((item): Edit => ({ path: [length++], value: item, insert: true }));
  return [...removed, ...added];
}

function differences(
  before: Record<string, unknown>,
  next: Record<string, unknown>,
  at: Path
): Edit[] {
  const dropped = Object.keys(before)
    .filter((key) => !(key in next))
    .map((key): Edit => ({ path: [...at, key], value: undefined }));
  const changed = Object.entries(next).flatMap(([key, value]): Edit[] => {
    const old = before[key];
    const [oldObject, newObject] = [asPlainObject(old), asPlainObject(value)];
    if (oldObject && newObject) return differences(oldObject, newObject, [...at, key]);
    return JSON.stringify(old) === JSON.stringify(value) ? [] : [{ path: [...at, key], value }];
  });
  return [...dropped, ...changed];
}
