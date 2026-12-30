/** Code-unit order, identical on every machine and locale, for byte-identical output. */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
