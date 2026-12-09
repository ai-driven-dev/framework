import { invalidJsonReason } from "../describe-error.js";
import { JsonParseError } from "../shared.error.js";

export type ParsedJson =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown };

export function tryParseJson(text: string | null): ParsedJson {
  if (text === null) return { ok: false, error: null };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    return { ok: false, error };
  }
}

/** The parsed value of a file a person or plugin author wrote; one that does not parse is refused by name. */
export function parseJsonOrRefuse(text: string, path: string): unknown {
  const parsed = tryParseJson(text);
  if (!parsed.ok) throw new JsonParseError(path, invalidJsonReason(parsed.error));
  return parsed.value;
}

/** Any failure other than absence (`ENOENT`) rethrows. */
export async function whenAbsent<T, F>(read: () => Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await read();
  } catch (error) {
    if (isErrnoException(error) && error.code === "ENOENT") return fallback;
    throw error;
  }
}

export function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
