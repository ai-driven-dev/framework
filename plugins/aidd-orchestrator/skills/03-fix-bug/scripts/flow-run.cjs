// @ts-check
"use strict";
// Where a flow run lives and how it is written, shared by the flow runtime and the hook that proves its calls.
// The pointer names the one open run of a git working tree; its folder is the worktree's own git dir, never tracked.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { STATE_MAX_AGE_MS } = require("./lib/state-age.cjs");

/**
 * @typedef {{ task: string, flow: string }} Pointer
 * @typedef {{ gitDir: string, top: string }} Repository
 */

const STATE_FILE = "flow.json";
const POINTER_FILE = "aidd-flow-run.json";
const JSON_INDENT = 2;
/** A hook runs on every matched tool call: git gets this long to answer, else the run is treated as absent. */
const GIT_BUDGET_MS = 1000;
const LOCK_ATTEMPTS = 50;
const LOCK_WAIT_MS = 20;
/** A lock older than this was left by a writer that died: it is taken over. */
const LOCK_STALE_MS = 5000;

/** The worktree's git dir and top folder, or undefined outside git or past the budget. @param {string} cwd @returns {Repository | undefined} */
function repositoryOf(cwd) {
  const asked = spawnSync("git", ["rev-parse", "--absolute-git-dir", "--show-toplevel"], { cwd, encoding: "utf8", timeout: GIT_BUDGET_MS, stdio: ["ignore", "pipe", "ignore"] });
  const [gitDir, top] = asked.status === 0 ? asked.stdout.split(/\r?\n/u) : [];
  return gitDir && top ? { gitDir: path.resolve(gitDir), top: path.resolve(top) } : undefined;
}

/** @param {Repository} repository */
const pointerFile = (repository) => path.join(repository.gitDir, POINTER_FILE);

/** When the run last changed: its last route or ledger write, else when it was pointed at. @param {Pointer} pointer @param {string} file */
function lastActivity(pointer, file) {
  for (const candidate of [path.join(pointer.task, STATE_FILE), file]) {
    try {
      return fs.statSync(candidate).mtimeMs;
    } catch {
      // a run with no state yet falls back to its pointer
    }
  }
  return 0;
}

/** The open run of the worktree holding `cwd`, or undefined; a pointer idle past the state age is removed. @param {string} cwd @returns {{ pointer: Pointer, repository: Repository } | undefined} */
function openRun(cwd) {
  const repository = repositoryOf(cwd);
  if (!repository) return undefined;
  const file = pointerFile(repository);
  let pointer;
  try {
    pointer = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
  if (typeof pointer?.task !== "string" || typeof pointer?.flow !== "string") return undefined;
  if (Date.now() - lastActivity(pointer, file) > STATE_MAX_AGE_MS) {
    fs.rmSync(file, { force: true });
    return undefined;
  }
  return { pointer, repository };
}

/** Writes beside the file then renames over it, so a reader never sees half a file. @param {string} file @param {unknown} value */
function writeJson(file, value) {
  const temp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temp, `${JSON.stringify(value, null, JSON_INDENT)}\n`);
    fs.renameSync(temp, file);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
}

/** Points the worktree holding `pointer.task` at this run; false outside git. @param {Pointer} pointer */
function pointAt(pointer) {
  const repository = repositoryOf(pointer.task);
  if (!repository) return false;
  writeJson(pointerFile(repository), pointer);
  return true;
}

/** Clears the pointer when it still names `task`. @param {string} task */
function releaseRun(task) {
  const open = openRun(task);
  if (open && path.resolve(open.pointer.task) === path.resolve(task)) fs.rmSync(pointerFile(open.repository), { force: true });
}

/** @param {number} ms */
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)), 0, 0, ms);

/** Whether the lock was taken; a stale one is taken over. @param {string} lock */
function takeLock(lock) {
  for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt++) {
    try {
      fs.closeSync(fs.openSync(lock, "wx"));
      return true;
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > LOCK_STALE_MS) fs.rmSync(lock, { force: true });
      } catch {
        // released between the two calls: the next attempt takes it
      }
      pause(LOCK_WAIT_MS);
    }
  }
  return false;
}

/**
 * Runs `change` on the run in `file` while no other writer holds it, and writes what it returns; `undefined` writes nothing.
 * The flow runtime and the hook both write the run, so every write goes through here.
 * @template T
 * @param {string} file
 * @param {(run: T | undefined) => T | undefined} change
 * @returns {T | undefined}
 */
function updateRun(file, change) {
  const lock = `${file}.lock`;
  if (!takeLock(lock)) throw new Error(`${file} is held by another writer`);
  try {
    const next = change(readRun(file));
    if (next !== undefined) writeJson(file, next);
    return next;
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { STATE_FILE, openRun, pointAt, releaseRun, updateRun, readRun };
