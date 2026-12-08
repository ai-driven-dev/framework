import { asPlainObject } from "./plain-object.js";

/** JSON with every object's keys sorted: two values that hold the same compare equal. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortedKeys(value));
}

function sortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedKeys);
  const object = asPlainObject(value);
  if (object === null) return value;
  return Object.fromEntries(
    Object.keys(object)
      .sort()
      .map((key) => [key, sortedKeys(object[key])])
  );
}
