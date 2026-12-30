/** An indexed read is possibly absent: say what was missing instead of asserting it away. */
export function present<T>(value: T | undefined, what = "value"): T {
  if (value === undefined) throw new Error(`expected ${what} to be present`);
  return value;
}
