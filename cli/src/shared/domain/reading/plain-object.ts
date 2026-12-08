import { tryParseJson } from "./json-file.js";

/** `null` is let through: it is what a value that is no plain object becomes anyway. */
function isRecordOrNull(value: unknown): value is Record<string, unknown> | null {
  return typeof value === "object" && !Array.isArray(value);
}

export function asPlainObject(value: unknown): Record<string, unknown> | null {
  return isRecordOrNull(value) ? value : null;
}

export function plainObjectIn(text: string | null): Record<string, unknown> | null {
  const parsed = tryParseJson(text);
  return parsed.ok ? asPlainObject(parsed.value) : null;
}
