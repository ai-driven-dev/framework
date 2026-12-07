import { applyEdits, modify, parse } from "jsonc-parser";

const FORMAT = { formattingOptions: { tabSize: 2, insertSpaces: true } };

const key = (item: unknown): string => JSON.stringify(item);

/** A list file edited item by item, so the comments around the person's items stay. */
export function itemsOver(current: string, next: readonly unknown[]): string {
  const before: unknown = parse(current, [], { allowTrailingComma: true });
  if (!Array.isArray(before)) return JSON.stringify(next, null, 2);
  const kept = new Set(next.map(key));
  const had = new Set(before.map(key));
  let text = current;
  for (let i = before.length - 1; i >= 0; i--) {
    if (kept.has(key(before[i]))) continue;
    text = applyEdits(text, modify(text, [i], undefined, FORMAT));
  }
  let length = before.filter((item) => kept.has(key(item))).length;
  for (const item of next.filter((it) => !had.has(key(it)))) {
    text = applyEdits(text, modify(text, [length++], item, { ...FORMAT, isArrayInsertion: true }));
  }
  return text;
}
