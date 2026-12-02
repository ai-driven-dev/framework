/** Copied byte for byte into each plugin's `hooks/lib/` and held identical by the `hook-rule-copies` check: edit one copy, then copy it over the others. */

const path = require("node:path");

const DEFAULT_WARNINGS_CAP = 10;

// A quoted word (`"rm"`) is read unquoted; any other quoted string is an argument, never a command or a redirection.
const QUOTED = /'[^']*'|"(?:[^"\\]|\\.)*"/gu;
const QUOTED_WORD = /^.[\w./-]+.$/u;
const ARITHMETIC = /\$\(\([^()]*\)\)/gu;

// A heredoc body is text fed to a command; a here-string (`<<<`) opens no body, nor does a `<<` inside quotes or arithmetic.
const HEREDOC = /(?<!<)<<(?!<)(-?)\s*(['"]?)([\w.-]+)\2/gu;

/** The text with every character but a line break blanked, so masked lines stay aligned. */
function blanked(text) {
  return text.replace(/[^\n]/gu, " ");
}

function withoutHeredocBodies(command) {
  const masked = command
    .replace(QUOTED, (quoted) => (QUOTED_WORD.test(quoted) ? quoted : blanked(quoted)))
    .replace(ARITHMETIC, blanked)
    .split("\n");
  const kept = [];
  const pending = [];
  for (const [index, raw] of command.split("\n").entries()) {
    const line = raw.replace(/\r$/u, "");
    if (pending.length > 0) {
      const { stripTabs, word } = pending[0];
      if ((stripTabs ? line.replace(/^\t+/u, "") : line) === word) pending.shift();
      continue;
    }
    kept.push(line);
    for (const match of masked[index].matchAll(HEREDOC)) pending.push({ stripTabs: match[1] === "-", word: match[3] });
  }
  return kept.join("\n");
}

// A file descriptor duplicated onto another (`2>&1`) and a redirection to /dev/null or PowerShell's `$null` write no file.
const FD_DUPLICATION = /(?<!\d)\d*>&(?:\d+|-)(?![\w./-])/gu;
const TO_DEV_NULL = /(?<!\d)(?:\d+|&)?>>?\|?\s*(?:\/dev\/null|\$null)(?![\w./-])/gu;
const REDIRECTION = />/u;

// The text is split where a command starts, each piece read word by word, so no pattern can backtrack across pieces.
const SEPARATOR = /[;&|()`\n]|\s-exec\s/u;
// `then`, `do`, `else` and `elif` open the command of a compound statement.
const RUNNERS = new Set(["sudo", "exec", "xargs", "env", "time", "nohup", "command", "{", "!", "then", "do", "else", "elif"]);
const ASSIGNMENT = /^\w+=/u;
// Names are compared lowercased: PowerShell ignores case.
const WRITE_COMMANDS = new Set([
  "tee",
  "mv",
  "cp",
  "rm",
  "touch",
  "mkdir",
  "rmdir",
  "patch",
  "apply_patch",
  "set-content",
  "sc",
  "add-content",
  "ac",
  "out-file",
  "new-item",
  "ni",
  "remove-item",
  "ri",
  "del",
  "erase",
  "rd",
  "move-item",
  "mi",
  "move",
  "copy-item",
  "cpi",
  "copy",
  "rename-item",
  "rni",
  "ren",
  "clear-content",
  "clc",
]);
const SED_IN_PLACE = /^(?:-[A-Za-z]*i|--in-place)/u;
// `-M` and `-m` load a module whose name follows (`-Mstrict`), so a bundle starting with one is no in-place flag.
const PERL_IN_PLACE = /^-[A-LN-Za-ln-z]*i/u;
const STASH_WRITES = new Set(["push", "pop", "apply", "drop", "clear"]);
const RESET_WRITES = new Set(["--hard", "--merge", "--keep"]);
const KNOWN = new Set([...RUNNERS, ...WRITE_COMMANDS, "sed", "perl", "find", "git"]);

/** A command word by its lowercased basename, so `/bin/rm` is `rm` and `Remove-Item` is `remove-item`. */
function nameOf(word) {
  return word.slice(word.lastIndexOf("/") + 1).toLowerCase();
}

/** The index of the word a piece of command line runs, past its runners and assignments. */
function commandIndex(words) {
  let index = 0;
  while (index < words.length) {
    if (ASSIGNMENT.test(words[index])) {
      index += 1;
      continue;
    }
    if (!RUNNERS.has(nameOf(words[index]))) return index;
    // `command -v` and `-V` only look the command up.
    if (words[index] === "command" && /^-[vV]$/u.test(words[index + 1] ?? "")) return words.length;
    index += 1;
    // The word after a flag is its argument (`sudo -u x`), unless it is a command this reader knows (`sudo -E rm`).
    while (index < words.length && words[index].startsWith("-")) {
      index += 1;
      if (index < words.length && !words[index].startsWith("-") && !KNOWN.has(nameOf(words[index]))) index += 1;
    }
  }
  return index;
}

function gitWrites(args) {
  let index = 0;
  while (index < args.length && args[index].startsWith("-")) index += /^-[cC]$/u.test(args[index]) ? 2 : 1;
  const rest = args.slice(index + 1);
  switch (args[index]) {
    case "apply":
    case "mv":
      return true;
    case "rm":
      return !rest.includes("--cached");
    case "reset":
      return rest.some((arg) => RESET_WRITES.has(arg));
    case "stash": {
      const action = rest.find((arg) => !arg.startsWith("-"));
      return action === undefined || STASH_WRITES.has(action);
    }
    case "restore":
      return !rest.includes("--staged") || rest.includes("--worktree");
    case "checkout":
      return !(rest.includes("-b") || rest.includes("-B")) || rest.includes("--");
    default:
      return false;
  }
}

function pieceWrites(piece) {
  const words = piece.trim().split(/\s+/u);
  const index = commandIndex(words);
  if (index >= words.length) return false;
  const name = nameOf(words[index]);
  const args = words.slice(index + 1);
  if (WRITE_COMMANDS.has(name)) return true;
  if (name === "sed") return args.some((arg) => SED_IN_PLACE.test(arg));
  if (name === "perl") return args.some((arg) => PERL_IN_PLACE.test(arg));
  if (name === "find") return args.includes("-delete");
  if (name === "git") return gitWrites(args);
  return false;
}

/** Whether a shell command's text matches a write form, read outside quoted strings and heredoc bodies. */
function isShellWrite(command) {
  if (typeof command !== "string") return false;
  const text = withoutHeredocBodies(command).replace(QUOTED, (quoted) => (QUOTED_WORD.test(quoted) ? quoted.slice(1, -1) : ""));
  if (REDIRECTION.test(text.replace(FD_DUPLICATION, "").replace(TO_DEV_NULL, ""))) return true;
  return text.split(SEPARATOR).some(pieceWrites);
}

function located({ file, line }) {
  return line === undefined ? file : `${file}:${line}`;
}

/** An excerpt on one line, its backslashes then its quotes escaped so the quoted span stays whole. */
function quoted(excerpt) {
  return excerpt === undefined ? "" : ` "${String(excerpt).replace(/\r?\n/gu, " ").replace(/\\/gu, "\\\\").replace(/"/gu, '\\"')}"`;
}

function errorLine(finding) {
  return `${located(finding)} ${finding.rule}${quoted(finding.excerpt)} => ${finding.fix}`;
}

/** The folder a reached file sits in, project-relative with forward slashes on every OS. */
function folderOf(file) {
  return path.posix.dirname(file.replace(/\\/gu, "/"));
}

/** Reached errors grouped by rule, fix and folder, in the order each group first appears. */
function reachedLines(reached) {
  const groups = new Map();
  for (const finding of reached) {
    const key = JSON.stringify([finding.rule, finding.fix, folderOf(finding.file)]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(finding);
  }

  return [...groups.values()].map((group) => {
    const [first] = group;
    if (group.length === 1) return errorLine(first);
    const folder = folderOf(first.file);
    // One excerpt stands for the group only when every member has it; any other would mislead.
    const shared = group.every((finding) => finding.excerpt === first.excerpt) ? first.excerpt : undefined;
    // A group within one file names it, as an excerpt is printed only when every member shares it.
    const oneFile = group.every((finding) => finding.file === first.file);
    const where = oneFile ? first.file.replace(/\\/gu, "/") : `${folder === "." ? "" : `${folder}/`}*`;
    return `${first.rule} ×${group.length} in ${where}${quoted(shared)} => ${first.fix}`;
  });
}

function counted(count, noun) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function formatFindings(plugin, findings, options = {}) {
  const { errors = [], reached = [], warnings = [] } = findings ?? {};
  const { warningsCap = DEFAULT_WARNINGS_CAP } = options;
  if (errors.length + reached.length + warnings.length === 0) return "";

  return [
    `${plugin}: ${counted(errors.length + reached.length, "error")}, ${counted(warnings.length, "warning")}`,
    ...errors.map(errorLine),
    ...reachedLines(reached),
    ...warnings.slice(0, warningsCap).map((finding) => `${located(finding)} ${finding.rule} warning ${finding.message} => ${finding.fix}`),
  ].join("\n");
}

module.exports = { isShellWrite, formatFindings };
