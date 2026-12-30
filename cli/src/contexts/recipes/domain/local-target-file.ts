import path from "node:path";

/** The file a link points at, or the linking file when none; undefined for bad URI encoding. */
export function localTargetFile(file: string, rawPath: string): string | undefined {
  if (!rawPath) return file;
  // biome-ignore lint/plugin: a path that is not valid URI encoding names no file
  try {
    return path.resolve(path.dirname(file), decodeURI(rawPath));
  } catch {
    return undefined;
  }
}
