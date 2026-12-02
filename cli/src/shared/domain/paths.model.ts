import { isAbsolute, posix, relative, sep, win32 } from "node:path";

/** Compares spelling, folded by `platform` for the containment test only, so the segments returned keep their casing; resolves neither side. */
export function segmentsUnder(base: string, path: string, platform: string): string[] | undefined {
  const normalizedBase = stripTrailingSeparator(base.replace(/\\/g, "/"));
  const normalizedPath = stripTrailingSeparator(path.replace(/\\/g, "/"));
  const compareBase = foldCase(normalizedBase, platform);
  const comparePath = foldCase(normalizedPath, platform);
  if (!comparePath.startsWith(`${compareBase}/`)) return undefined;
  const remainder = normalizedPath.slice(normalizedBase.length + 1);
  return remainder.split("/");
}

export function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function stripTrailingSeparator(p: string): string {
  return p.endsWith("/") ? p.slice(0, -1) : p;
}

function foldCase(p: string, platform: string): string {
  return platform === "win32" ? p.toLowerCase() : p;
}

/** `platform` is always a parameter, so a test can exercise the win32 branch on any OS. */
export function samePathSegment(a: string, b: string, platform: string): boolean {
  return platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

/** A plain `Set` compares by exact string, so on win32 two entries differing only in case would survive as two. */
export function dedupePathSegments(roots: readonly string[], platform: string): string[] {
  const deduped: string[] = [];
  for (const root of roots) {
    if (!deduped.some((seen) => samePathSegment(seen, root, platform))) deduped.push(root);
  }
  return deduped;
}

// Both sides are expected already resolved: this compares spelling and separators, so nesting is recognised on Windows too.
export function pathContainsOrEquals(outer: string, inner: string): boolean {
  const normalizedOuter = outer.replace(/\\/g, "/");
  const normalizedInner = inner.replace(/\\/g, "/");
  return normalizedOuter === normalizedInner || normalizedInner.startsWith(`${normalizedOuter}/`);
}

/** A `realpath` answer and a path a host stored name one directory in two spellings on Windows, and `===` calls them different. */
export function samePath(a: string, b: string, platform: string): boolean {
  if (platform !== "win32") return a === b;
  const folded = (p: string): string => p.replace(/\\/g, "/").toLowerCase();
  return folded(a) === folded(b);
}

export function pathsOverlap(a: string, b: string): boolean {
  return pathContainsOrEquals(a, b) || pathContainsOrEquals(b, a);
}

/** Forward slashes whatever the platform, so a tree written on Windows and read on Linux names the same file. */
export function posixRelative(base: string, target: string, platform: string): string {
  const impl = pathRulesOf(platform);
  return impl.relative(base, target).split(impl.sep).join("/");
}

export function homeNamed(home: string, path: string, platform: string): string {
  return `~/${posixRelative(home, path, platform)}`;
}

export function pathRulesOf(platform: string): typeof posix {
  return platform === "win32" ? win32 : posix;
}

export type PathContainment = (candidate: string, boundary: string) => boolean;

/** Both arguments must be resolved: unresolved strings catch neither a `..` segment, which `path.join` erases, nor a directory that turned into a symlink. */
export const isWithin: PathContainment = (candidate, boundary) => {
  const rel = relative(boundary, candidate);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
};

export const isStrictlyWithin: PathContainment = (candidate, boundary) =>
  relative(boundary, candidate) !== "" && isWithin(candidate, boundary);
