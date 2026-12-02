"use strict";
// Whole tree, never the staged files: a path dies when the file it names is deleted, in a commit that touches no page; anchored on a real top-level entry rather than on "looks like a path", which would report MIME types and shell fragments.
const fs = require("node:fs");
const path = require("node:path");

/** Prose this repository owns and can keep true, besides its root markdown. */
const SCANNED = ["docs", "aidd_docs/memory"];

/** Paths the prose names as something the reader creates, never as its own content: `.aidd/config.json` (the telemetry opt-in a repository commits) and `.agents/hooks.json` (written by an Antigravity install). */
const READER_CREATED = new Set([".aidd/config.json", ".agents/hooks.json"]);

const BACKTICKED = /`([^`\n]+)`/gu;

/** `cli/` prose cites paths relative to the package, so it has its own anchors; a finished task plan is a record, and holding it true would forbid ever moving a file. */
const CLI_SCANNED = [
  "../.claude/skills/working-on-cli",
  "../aidd_docs/memory/internal/cli",
  "ARCHITECTURE.md",
  "README.md",
  "vitest.config.ts",
  "knip.json",
  "tsup.config.ts",
  "stryker.conf.json",
];

const FENCED_BLOCK = /```[\s\S]*?```/gu;

/** A bare `application/` or `domain/` is not matched: `application/json` is a media type; neither is a hyphenated folder (`extra-contexts/`) or a folder of a skill (`references/contexts/`). */
const CLI_CITED_PATH = /\b(?:src|tests)\/[A-Za-z0-9_./-]+|(?<![-/])\b(?:kernel|contexts|presentation|runtime)\/[A-Za-z0-9_./-]+|(?<!\/)\bshared\/[A-Za-z0-9_./-]+/gu;

/** Read from disk: a new directory joins the check by existing, a deleted one stops being an anchor. */
const topLevelEntries = (root) => new Set(fs.readdirSync(root).filter((entry) => entry !== ".git"));

function referencedPaths(content, entries) {
  const found = [];
  for (const [index, line] of content.split("\n").entries()) {
    for (const match of line.matchAll(BACKTICKED)) {
      const token = match[1].trim();
      // A command, a placeholder, a version range or a glob is not a path to resolve.
      if (/[\s<>*$|…]/u.test(token)) continue;
      if (token.startsWith(">") || token.startsWith("=")) continue;
      // Files only: a bare directory is usually a shape rather than a location.
      if (!path.extname(token)) continue;
      if (READER_CREATED.has(token)) continue;
      if (!entries.has(token.split("/")[0])) continue;
      found.push({ target: token, line: index + 1 });
    }
  }
  return found;
}

function markdownUnder(root, dir) {
  const absolute = path.resolve(root, dir);
  if (!fs.existsSync(absolute)) return [];
  return fs
    .readdirSync(absolute, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => path.join(entry.parentPath ?? entry.path, entry.name));
}

function scannedFiles(root) {
  const rootMarkdown = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => path.join(root, entry.name));
  return [...rootMarkdown, ...SCANNED.flatMap((dir) => markdownUnder(root, dir))];
}

function deadReferences(root, files = scannedFiles(root)) {
  const entries = topLevelEntries(root);
  return files.flatMap((file) =>
    referencedPaths(fs.readFileSync(file, "utf8"), entries)
      .filter(({ target }) => !fs.existsSync(path.resolve(root, target)))
      .map(({ line, target }) => ({ file, line, target })),
  );
}

/** Each cited path once, at its first line; a fence keeps its lines so the numbers stay true. */
function cliCitations(content) {
  const prose = content.replace(FENCED_BLOCK, (fence) => fence.replace(/[^\n]/gu, ""));
  const first = new Map();
  for (const [index, line] of prose.split("\n").entries()) {
    for (const [cited] of line.matchAll(CLI_CITED_PATH)) {
      const target = cited.replace(/[./]+$/u, "");
      if (target.includes("/") && !first.has(target)) first.set(target, index + 1);
    }
  }
  return [...first].map(([target, line]) => ({ target, line }));
}

/** A `.js` specifier names a `.ts` file in ESM output. */
function cliPathExists(cliRoot, relativePath) {
  const exists = (candidate) => fs.existsSync(path.join(cliRoot, candidate));
  return exists(relativePath) || (relativePath.endsWith(".js") && exists(relativePath.replace(/\.js$/u, ".ts")));
}

/** Every file of the cli sources; a source that is not there throws rather than being skipped. */
function cliFiles(root, sources = CLI_SCANNED) {
  const cliRoot = path.join(root, "cli");
  return sources.flatMap((source) => {
    const absolute = path.join(cliRoot, source);
    if (!fs.statSync(absolute).isDirectory()) return [absolute];
    return fs
      .readdirSync(absolute, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath ?? entry.path, entry.name));
  });
}

/** A tree without `cli/` holds no cli prose to check. */
function deadCliReferences(root) {
  const cliRoot = path.join(root, "cli");
  if (!fs.existsSync(cliRoot)) return [];
  return cliFiles(root).flatMap((file) =>
    cliCitations(fs.readFileSync(file, "utf8"))
      .filter(({ target }) => !cliPathExists(cliRoot, target.startsWith("src/") || target.startsWith("tests/") ? target : `src/${target}`))
      .map(({ target, line }) => ({ file, line, target })),
  );
}

module.exports = (ctx) =>
  [...deadReferences(ctx.root), ...deadCliReferences(ctx.root)].map(({ file, line, target }) => ({ file: path.relative(ctx.root, file).split(path.sep).join("/"), line, offending: target, fix: `${target} names nothing on disk` }));
module.exports.referencedPaths = referencedPaths;
module.exports.topLevelEntries = topLevelEntries;
module.exports.scannedFiles = scannedFiles;
module.exports.deadReferences = deadReferences;
module.exports.cliFiles = cliFiles;
module.exports.CLI_SCANNED = CLI_SCANNED;
module.exports.deadCliReferences = deadCliReferences;
