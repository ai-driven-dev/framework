/** Code-unit order, the same on every machine and locale: a file that must come out byte for byte the same needs it. */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
