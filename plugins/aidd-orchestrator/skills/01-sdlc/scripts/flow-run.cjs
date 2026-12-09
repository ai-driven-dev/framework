// @ts-check
"use strict";
// Where a flow run lives and how it is written, shared by the flow runtime and the hook that proves its calls.
// The pointer names the one open run of a git working tree; its folder is the worktree's own git dir, never tracked.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { STATE_MAX_AGE_MS } = require("./lib/state-age.cjs");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ kind: "skill" | "agent", id: string, fallback?: true }} Call A skill or agent a call node draws or a host showed; `fallback` marks the host's own subagent.
 * @typedef {Call & { at: string, phase: string }} Proof
 * @typedef {{ flow: string, mode: Mode, at: string, since: string, route: Step[], calls?: Proof[], seen?: { kinds: Call["kind"][] }, waiting?: boolean, heldAt?: string }} Run
 * @typedef {{ task: string, flow: string, owner: string }} Pointer The open run: its task folder, its flow folder, and who proves it.
 * @typedef {{ gitDir: string, top: string }} Repository
 * @typedef {{ pointer: Pointer, idle: boolean }} Pointed
 */

const STATE_FILE = "flow.json";
const POINTER_FILE = "aidd-flow-run.json";
const JSON_INDENT = 2;
/** A hook runs on every matched tool call: git gets this long to answer, else the run is treated as absent. */
const GIT_BUDGET_MS = 1000;
const LOCK_ATTEMPTS = 50;
const LOCK_WAIT_MS = 20;
/**
 * A lock older than this was left by a writer that died, and is taken over. Two writers finding the same dead lock at
 * once can both take it: a writer holds it for milliseconds, so that needs a crash and a race within one wait.
 */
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

/** The pointer of the worktree, and whether its run sat idle past the state age. @param {Repository} repository @returns {Pointed | undefined} */
function readPointer(repository) {
  const file = pointerFile(repository);
  try {
    const pointer = JSON.parse(fs.readFileSync(file, "utf8"));
    if (typeof pointer?.task !== "string" || typeof pointer?.flow !== "string" || typeof pointer?.owner !== "string") return undefined;
    return { pointer, idle: Date.now() - lastActivity(pointer, file) > STATE_MAX_AGE_MS };
  } catch {
    return undefined;
  }
}

/** Removes the pointer. @param {Repository} repository */
function dropPointer(repository) {
  fs.rmSync(pointerFile(repository), { force: true });
}

/** The live open run of the worktree holding `cwd`; an idle pointer is removed. @param {string} cwd @returns {{ pointer: Pointer, repository: Repository } | undefined} */
function openRun(cwd) {
  const repository = repositoryOf(cwd);
  const pointed = repository && readPointer(repository);
  if (!repository || !pointed) return undefined;
  if (pointed.idle) return void dropPointer(repository);
  return { pointer: pointed.pointer, repository };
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

/** Points the worktree at this run. @param {Repository} repository @param {Pointer} pointer */
function pointAt(repository, pointer) {
  writeJson(pointerFile(repository), pointer);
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
 * @param {string} file
 * @param {(run: Run | undefined) => Run | undefined} change
 * @returns {Run | undefined}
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

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file @returns {Run | undefined} */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { STATE_FILE, JSON_INDENT, repositoryOf, readPointer, dropPointer, openRun, pointAt, updateRun, readRun };
