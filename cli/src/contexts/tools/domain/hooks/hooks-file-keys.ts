/** Whether a hooks file holds a key besides the ones its format owns, so deleting it loses a person's. */
export function holdsKeyBesides(content: string, owned: readonly string[]): boolean {
  const file: unknown = JSON.parse(content);
  if (typeof file !== "object" || file === null) return false;
  return Object.keys(file).some((key) => !owned.includes(key));
}
