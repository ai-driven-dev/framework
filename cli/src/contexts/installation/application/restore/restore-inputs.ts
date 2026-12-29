/** Null when no file was named, so every path counts. */
export function buildFileFilter(files: string[] | undefined): ((p: string) => boolean) | null {
  if (!files || files.length === 0) return null;
  return (relativePath: string) => files.some((entry) => matchesEntry(relativePath, entry));
}

function matchesEntry(relativePath: string, entry: string): boolean {
  const basename = entry.split("/").at(-1) ?? entry;
  const isDirectoryPrefix = entry.endsWith("/") || !basename.includes(".");
  if (!isDirectoryPrefix) return relativePath === entry;
  return relativePath.startsWith(entry.endsWith("/") ? entry : `${entry}/`);
}
