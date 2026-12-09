
const fs = require("node:fs");
const path = require("node:path");
const { proseLines } = require("./markdown.cjs");

const BACKTICKED = /`([^`\n]+)`/gu;
const IGNORED_ENTRY = ".git";

// A line, range, anchor or query after a path points inside the file: the file must exist.
const LOCATION_SUFFIX = /(?::L?\d+(?:[-:]L?\d+)?|#.*|\?.*)$/u;

function isUnder(realRoot, real) {
  return real === realRoot || real.startsWith(realRoot + path.sep);
}

/** Walks segments from the root without following a link; stops at the first that leaves it. */
function staysUnder(root, realRoot, segments) {
  let current = root;
  for (const segment of segments) {
    current = path.join(current, segment);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch {
      return true;
    }
    if (!stat.isSymbolicLink()) continue;
    try {
      if (!isUnder(realRoot, fs.realpathSync(current))) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** Whether a folder holds a `.git` folder or worktree file; a link is none. */
function holdsRepository(dir) {
  try {
    return !fs.lstatSync(path.join(dir, IGNORED_ENTRY)).isSymbolicLink();
  } catch {
    return false;
  }
}

/** The nearest folder above `root` holding a repository's `.git`, or null. */
function repositoryRootAbove(root) {
  for (let dir = path.dirname(root); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (holdsRepository(dir)) return dir;
  }
  return null;
}

function namesIn(dir) {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

function textOrEmpty(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

/** Segments match by exact name, so a case-insensitive disk answers as a case-sensitive one. */
function existsExact(base, segments) {
  let dir = base;
  for (const segment of segments) {
    if (!namesIn(dir).includes(segment)) return false;
    dir = path.join(dir, segment);
  }
  return true;
}

/** Whether a file exists under `base` along `segments`, never through a link out of `base`. */
function existsUnder(base, segments) {
  return staysUnder(base, fs.realpathSync(base), segments) && existsExact(base, segments);
}

/** Null for a form this reader leaves out (negation, inner slash, `**`, `?`, `[...]`). */
function ignoreRule(line) {
  const pattern = line.trim();
  if (pattern === "" || pattern.startsWith("#")) return null;
  const anchored = pattern.startsWith("/");
  const directoryOnly = pattern.endsWith("/");
  const name = pattern.slice(anchored ? 1 : 0, directoryOnly ? -1 : undefined);
  if (name === "" || (name.includes("*") && !(name.startsWith("*") && !name.slice(1).includes("*")))) return null;
  const matches = name.startsWith("*") ? (segment) => segment.endsWith(name.slice(1)) : (segment) => segment === name;
  return { anchored, directoryOnly, matches };
}

function ignores(rule, segments) {
  const last = segments.length - 1;
  const candidates = rule.anchored ? [0] : segments.keys();
  for (const index of candidates) {
    if (index <= last && rule.matches(segments[index]) && (!rule.directoryOnly || index < last)) return true;
  }
  return false;
}

/** Whether a `.gitignore` from `top` down to the file's folder ignores the file. */
function ignoredFrom(top, file) {
  const parts = path.relative(top, file).split(path.sep);
  let dir = top;
  for (let depth = 0; depth < parts.length; depth += 1) {
    const rules = textOrEmpty(path.join(dir, ".gitignore")).split(/\r?\n/u).map(ignoreRule).filter(Boolean);
    if (rules.some((rule) => ignores(rule, parts.slice(depth)))) return true;
    dir = path.join(dir, parts[depth]);
  }
  return false;
}

/** Whether a path sits in an empty submodule that `.gitmodules` declares under `base`. */
function inEmptySubmodule(base, segments) {
  const declared = [...textOrEmpty(path.join(base, ".gitmodules")).matchAll(/^\s*path\s*=\s*(\S+)\s*$/gmu)].map((match) => match[1]);
  return declared.some((module) => {
    const parts = module.split("/").filter(Boolean);
    return parts.every((part, index) => segments[index] === part) && namesIn(path.join(base, ...parts)).length === 0;
  });
}

/** Whether a path is absent by design: under an ignored folder or an uninitialised submodule. */
function absentByDesign(base, top, segments) {
  return inEmptySubmodule(base, segments) || ignoredFrom(top, path.resolve(base, ...segments));
}

/** Anchored on a real top-level entry: anything wider reports MIME types and shell fragments. */

/** Limit: a path never leaves its root: a `..` segment is not checked, nor is a link out. */
function deadPaths(text, root, folder = root) {
  const heads = new Set(namesIn(root).filter((entry) => entry !== IGNORED_ENTRY).map((entry) => entry.toLowerCase()));
  const realRoot = fs.realpathSync(root);
  // A root inside a repository, a subproject's, also reads a path from the repository's root.
  const repository = holdsRepository(root) ? null : repositoryRootAbove(path.resolve(root));
  const found = [];

  for (const { number, text: line } of proseLines(text)) {
    for (const match of line.matchAll(BACKTICKED)) {
      const token = match[1].trim();
      // A command, a placeholder, a version range or a glob is not a path to resolve.
      if (/[\s<>{}*$|…]/u.test(token)) continue;
      if (token.startsWith(">") || token.startsWith("=")) continue;
      const file = token.replace(LOCATION_SUFFIX, "");
      // Files only: a bare directory is usually a shape rather than a location.
      if (!/\.[^./]+$/u.test(file)) continue;
      // A `*.local.*` file is the reader's own and ignored by git: its absence is its normal state.
      if (/\.local\./u.test(file)) continue;
      const segments = file.split("/");
      if (segments.some((segment) => segment.startsWith(":"))) continue;
      if (!heads.has(segments[0].toLowerCase()) || segments.includes("..")) continue;
      if (!staysUnder(root, realRoot, segments)) continue;
      if (existsExact(root, segments)) continue;
      if (folder !== root && existsUnder(folder, segments)) continue;
      if (repository !== null && existsUnder(repository, segments)) continue;
      if (absentByDesign(root, repository ?? root, segments)) continue;
      if (repository !== null && absentByDesign(repository, repository, segments)) continue;
      found.push({ line: number, path: token });
    }
  }

  return found;
}

module.exports = { deadPaths, namesIn };
