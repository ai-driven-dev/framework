#!/usr/bin/env node
/** The command's own exit code passes through untouched, or test failures get lost. */

/** Git exports GIT_DIR, so a suite's `git init` can write stubs into the real .git/hooks. */

const { spawnSync, execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

const USAGE_EXIT = 2;
const CHANGED_EXIT = 1;

/** A worktree's `.git` is a file and `core.hooksPath` moves the directory: not `.git/hooks`. */
function repositoryHooksDir() {
  try {
    return execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-path", "hooks"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
  } catch {
    return null;
  }
}

/** `null`, not an empty object, for an absent directory: else one appearing would be no change. */
function snapshotDirectory(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  const shot = {};
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      shot[entry.name] = { link: fs.readlinkSync(full) };
      continue;
    }
    if (!entry.isFile()) {
      shot[entry.name] = { directory: true };
      continue;
    }
    // One open, then size, mode and bytes through that descriptor: two path reads leave a window.
    let stat;
    let bytes;
    let fd;
    try {
      fd = fs.openSync(full, "r");
      stat = fs.fstatSync(fd);
      bytes = fs.readFileSync(fd);
    } catch (err) {
      if (err.code === "ENOENT") continue;
      throw err;
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
    shot[entry.name] = {
      size: stat.size,
      mode: stat.mode & 0o777,
      // The hash, not the size alone: a hook replaced by a stub can be the same length.
      hash: createHash("sha256").update(bytes).digest("hex").slice(0, 16),
    };
  }
  return shot;
}

function describeEntry(name, before, after) {
  if (before.link !== undefined || after.link !== undefined) {
    return before.link === after.link ? null : `changed (symlink target): ${name}`;
  }
  if (before.hash !== after.hash) return `changed (content): ${name}`;
  if (before.size !== after.size) return `changed (size): ${name}`;
  if (before.mode !== after.mode) {
    const octal = (m) => `0${(m ?? 0).toString(8)}`;
    return `changed (mode ${octal(before.mode)} -> ${octal(after.mode)}): ${name}`;
  }
  return null;
}

function describeChanges(before, after) {
  if (before === null && after === null) return [];
  if (before === null) return [`the watched directory appeared: ${Object.keys(after).join(", ")}`];
  if (after === null) return ["the watched directory disappeared"];

  const changes = [];
  for (const name of Object.keys(after)) {
    if (before[name] === undefined) changes.push(`added: ${name}`);
  }
  for (const name of Object.keys(before)) {
    if (after[name] === undefined) {
      changes.push(`removed: ${name}`);
      continue;
    }
    const change = describeEntry(name, before[name], after[name]);
    if (change !== null) changes.push(change);
  }
  return changes;
}

/** `--watch <dir>` any number of times, then `--`, then the command. */
function parseArgs(argv) {
  const watch = [];
  let index = 0;
  while (index < argv.length && argv[index] !== "--") {
    if (argv[index] === "--watch" && argv[index + 1] !== undefined) {
      watch.push(argv[index + 1]);
      index += 2;
      continue;
    }
    return { error: `Unexpected argument: ${argv[index]}` };
  }
  const command = argv.slice(index + 1);
  if (command.length === 0) return { error: "No command given after `--`; nothing to run." };
  return { watch, command };
}

function runCli(argv = process.argv.slice(2), logger = console.error) {
  const parsed = parseArgs(argv);
  if (parsed.error !== undefined) {
    logger(`❌ ${parsed.error}`);
    logger("  Usage: check-tests-leave-git-alone.js [--watch <dir>]... -- <command...>");
    return USAGE_EXIT;
  }

  const watched = parsed.watch.length > 0 ? parsed.watch : [repositoryHooksDir()].filter(Boolean);
  if (watched.length === 0) {
    logger("❌ No directory to watch, and git could not name this repository's hooks path.");
    return USAGE_EXIT;
  }

  const before = watched.map((dir) => [dir, snapshotDirectory(dir)]);
  const [command, ...rest] = parsed.command;
  // The command gets its own temp folder, deleted after: a test that forgets its own leaves nothing behind.
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-tests-"));
  const env = { ...process.env, TMPDIR: temp, TMP: temp, TEMP: temp };
  let run;
  try {
    run = spawnSync(command, rest, { stdio: "inherit", env });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }

  const problems = before.flatMap(([dir, shot]) =>
    describeChanges(shot, snapshotDirectory(dir)).map((change) => `${dir}\n    ${change}`)
  );

  if (problems.length > 0) {
    logger(`\n❌ that run changed ${problems.length} thing(s) under a watched directory`);
    for (const problem of problems) logger(`  ${problem}`);
    logger("  A test must never write into this repository's own git directory.");
    logger("  Git exports GIT_DIR and friends into everything it spawns: strip GIT_* from the");
    logger("  environment a test hands to git, or the test operates on this repository.");
    return CHANGED_EXIT;
  }

  return run.status === null ? CHANGED_EXIT : run.status;
}

module.exports = { snapshotDirectory, describeChanges, parseArgs, repositoryHooksDir, runCli };

if (require.main === module) process.exit(runCli());
