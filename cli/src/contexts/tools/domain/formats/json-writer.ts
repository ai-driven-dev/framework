/** A profile hands in the adapter that keeps comments, so no domain file imports a JSONC lib. */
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
