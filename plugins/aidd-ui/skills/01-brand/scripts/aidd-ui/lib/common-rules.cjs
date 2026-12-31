/** Copied byte for byte into each plugin's `hooks/lib/`, held identical by `hook-rule-copies`. */
const path = require("node:path");

// A quoted word (`"rm"`) reads unquoted; any other quoted string is an argument.
const QUOTED = /'[^']*'|"(?:[^"\\]|\\.)*"/gu;
const QUOTED_WORD = /^.[\w./-]+.$/u;
const ARITHMETIC = /\$\(\([^()]*\)\)/gu;

// A heredoc body is text fed to a command; `<<<` and a `<<` in quotes or arithmetic open none.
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

// `2>&1` and a redirection to /dev/null or PowerShell's `$null` write no file.
const FD_DUPLICATION = /(?<!\d)\d*>&(?:\d+|-)(?![\w./-])/gu;
const TO_DEV_NULL = /(?<!\d)(?:\d+|&)?>>?\|?\s*(?:\/dev\/null|\$null)(?![\w./-])/gu;
const REDIRECTION = />/u;

// Split where a command starts and read word by word: no pattern backtracks across pieces.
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
// `-M` and `-m` load a module (`-Mstrict`), so a bundle starting with one is no in-place flag.
const PERL_IN_PLACE = /^-[A-LN-Za-ln-z]*i/u;
const STASH_WRITES = new Set(["push", "pop", "apply", "drop", "clear"]);
const RESET_WRITES = new Set(["--hard", "--merge", "--keep"]);
const KNOWN = new Set([...RUNNERS, ...WRITE_COMMANDS, "sed", "perl", "find", "git"]);

/** A command word by lowercased basename: `/bin/rm` is `rm`, `Remove-Item` is `remove-item`. */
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
    // The word after a flag is its argument (`sudo -u x`), unless a known command (`sudo -E rm`).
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

/** Whether a shell command matches a write form, outside quoted strings and heredoc bodies. */
function isShellWrite(command) {
  if (typeof command !== "string") return false;
  const text = withoutHeredocBodies(command).replace(QUOTED, (quoted) => (QUOTED_WORD.test(quoted) ? quoted.slice(1, -1) : ""));
  if (REDIRECTION.test(text.replace(FD_DUPLICATION, "").replace(TO_DEV_NULL, ""))) return true;
  return text.split(SEPARATOR).some(pieceWrites);
}

function located({ file, line }) {
  return line === undefined ? file : `${file}:${line}`;
}

/** An excerpt on one line, backslashes then quotes escaped so the quoted span stays whole. */
function quoted(excerpt) {
  return excerpt === undefined ? "" : ` "${String(excerpt).replace(/\r?\n/gu, " ").replace(/\\/gu, "\\\\").replace(/"/gu, '\\"')}"`;
}

function errorLine(finding) {
  return `${located(finding)} ${finding.rule}${quoted(finding.excerpt)} => ${finding.fix}`;
}

/** One line per rule, folder and fix: its first warning, then how many more. */
function warningLines(warnings) {
  const groups = new Map();
  for (const finding of warnings) {
    const folder = path.posix.dirname(finding.file);
    const key = JSON.stringify([finding.rule, folder, finding.fix]);
    const group = groups.get(key);
    if (group) group.more += 1;
    else groups.set(key, { finding, folder, more: 0 });
  }
  return [...groups.values()].map(({ finding, folder, more }) => {
    const rest = more ? `, and ${more} more in ${folder}` : "";
    return `${located(finding)} ${finding.rule} warning ${finding.message}${rest} => ${finding.fix}`;
  });
}

function counted(count, noun) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function formatFindings(plugin, findings) {
  const { errors = [], warnings = [] } = findings ?? {};
  if (errors.length + warnings.length === 0) return "";

  return [
    `${plugin}: ${counted(errors.length, "error")}, ${counted(warnings.length, "warning")}`,
    ...errors.map(errorLine),
    ...warningLines(warnings),
  ].join("\n");
}

module.exports = { isShellWrite, formatFindings, located, quoted };
