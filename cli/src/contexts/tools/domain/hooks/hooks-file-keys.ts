import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";

/** Whether a hooks file holds a key besides the ones its format owns, so deleting it loses a person's; a file that does not read as JSON is kept. */
export function holdsKeyBesides(content: string, owned: readonly string[]): boolean {
  const parsed = tryParseJson(content);
  if (!parsed.ok) return true;
  const file = parsed.value;
  if (typeof file !== "object" || file === null) return false;
  return Object.keys(file).some((key) => !owned.includes(key));
}
