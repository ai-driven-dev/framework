/** A profile hands it the adapter that keeps a person's comments, so no domain file imports a JSONC library. */
export interface JsonWriter {
  rewrite(current: string, next: Record<string, unknown>): string;
}

export function keepingComments(
  writer: JsonWriter | undefined,
  existing: string | null,
  next: string
): string {
  if (writer === undefined || existing === null || existing === next) return next;
  return writer.rewrite(existing, JSON.parse(next));
}
