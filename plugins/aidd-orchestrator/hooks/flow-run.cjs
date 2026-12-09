// @ts-check
"use strict";
// Where a flow run lives, shared by the flow runtime and the hook that proves its calls.
// The task folder's flow.json holds the run itself: its flow, mode, phase and route, committed with the task.
// The ledger holds what proves the current phase: the one open run of a git working tree, its calls and its holds.
// It lives in the worktree's own git dir, never tracked; a model with a shell can still write it.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ kind: "skill" | "agent", id: string, fallback?: true }} Call A skill or agent a call node draws or a host showed; `fallback` marks the host's own subagent.
 * @typedef {{ flow: string, mode: Mode, at: string, route: Step[] }} Run
 * @typedef {{ task: string, flow: string, owner: string, calls: Call[], kinds?: Call["kind"][], waiting?: true, held?: true }} Ledger The open run of a worktree, with what proves its current phase: the calls the host showed, and the kinds of call it shows at all.
 * @typedef {{ gitDir: string }} Repository
 */

// Who proves the runs of a flow holding this file: sync stamps the plugin that ships the flow, a flow the generator scaffolds keeps project.
const OWNER = "aidd-orchestrator";
const STATE_FILE = "flow.json";
const LEDGER_FILE = "aidd-flow-run.json";
// What the host shows, noted by the hook right before a runtime command runs and taken by that command.
const SHOWN_FILE = "aidd-flow-host.json";
// One lock guards every flow write of a worktree: kept in its git dir, a crash never leaves it in a task folder.
const LOCK_FILE = "aidd-flow-run.lock";
const JSON_INDENT = 2;
// A writer holds the lock for one read and one write: 50 waits of 20 ms outlast any live one.
const LOCK_ATTEMPTS = 50;
const LOCK_WAIT_MS = 20;
/** What a change returns to remove the file it read. */
const DROP = Symbol("drop");

/** The worktree's git dir, or undefined outside git. @param {string} cwd @returns {Repository | undefined} */
function repositoryOf(cwd) {
  const asked = spawnSync("git", ["rev-parse", "--absolute-git-dir"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const gitDir = asked.status === 0 ? asked.stdout.trim() : "";
  return gitDir ? { gitDir: path.resolve(gitDir) } : undefined;
}

/** @param {Repository} repository */
const ledgerFile = (repository) => path.join(repository.gitDir, LEDGER_FILE);

/** The worktree's ledger, or undefined when it has none or it is not one. @param {Repository} repository @returns {Ledger | undefined} */
function readLedger(repository) {
  try {
    const ledger = JSON.parse(fs.readFileSync(ledgerFile(repository), "utf8"));
    const valid = typeof ledger?.task === "string" && typeof ledger?.flow === "string" && typeof ledger?.owner === "string" && Array.isArray(ledger?.calls);
    return valid ? ledger : undefined;
  } catch {
    return undefined;
  }
}

/** The open run of the worktree holding `cwd`. @param {string} cwd @returns {{ ledger: Ledger, repository: Repository } | undefined} */
function openRun(cwd) {
  const repository = repositoryOf(cwd);
  const ledger = repository && readLedger(repository);
  return repository && ledger ? { ledger, repository } : undefined;
}

/**
 * Writes beside the file then renames over it, so a reader never sees half a file. The temporary file stays beside it:
 * a rename never crosses file systems, so only a writer killed between the two calls leaves one behind.
 * @param {string} file @param {unknown} value
 */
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

/** @param {number} ms */
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)), 0, 0, ms);

/** @param {unknown} error */
const codeOf = (error) => (error instanceof Error && "code" in error ? error.code : undefined);

/** The pid a lock names; NaN when it is gone or names none. @param {string} lock */
function pidIn(lock) {
  try {
    return Number.parseInt(fs.readFileSync(lock, "utf8"), 10);
  } catch (error) {
    if (codeOf(error) === "ENOENT") return Number.NaN;
    throw error;
  }
}

/** Whether no process runs as `pid`; another user's process answers EPERM, so it is alive. @param {number} pid */
function gone(pid) {
  if (!Number.isInteger(pid)) return true;
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return codeOf(error) === "ESRCH";
  }
}

/** Whether this process created the lock. It links a file already holding its pid, so a lock never exists empty. @param {string} lock */
function createLock(lock) {
  const temp = `${lock}.${process.pid}`;
  fs.writeFileSync(temp, String(process.pid));
  try {
    fs.linkSync(temp, lock);
    return true;
  } catch (error) {
    if (codeOf(error) === "EEXIST") return false;
    throw error;
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

/**
 * Removes the lock of `pid`, a writer that is gone. The lock is first moved aside under this process's name and read
 * again: one a live writer took meanwhile is put back, never deleted.
 * @param {string} lock @param {number} pid
 */
function takeOver(lock, pid) {
  const aside = `${lock}.${process.pid}.aside`;
  try {
    fs.renameSync(lock, aside);
  } catch (error) {
    if (codeOf(error) === "ENOENT") return;
    throw error;
  }
  try {
    if (!Object.is(pidIn(aside), pid)) fs.linkSync(aside, lock);
  } catch (error) {
    // Limit: when a third writer took the lock in between, the moved writer's lock is lost and two writers run.
    if (codeOf(error) !== "EEXIST") throw error;
  } finally {
    fs.rmSync(aside, { force: true });
  }
}

/** Whether the lock was taken within the attempts; one whose writer is gone is taken over. @param {string} lock */
function takeLock(lock) {
  for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt++) {
    if (createLock(lock)) return true;
    const pid = pidIn(lock);
    if (gone(pid)) takeOver(lock, pid);
    else pause(LOCK_WAIT_MS);
  }
  return false;
}

/**
 * Runs `change` on the JSON in `file` while no other writer holds the worktree's lock, and writes what it returns;
 * `undefined` writes nothing, `DROP` removes the file. Outside git the lock sits beside the file.
 * @template T
 * @param {string} file
 * @param {Repository | undefined} repository
 * @param {(value: T | undefined) => T | typeof DROP | undefined} change
 * @returns {T | undefined}
 */
function updateJson(file, repository, change) {
  const lock = repository ? path.join(repository.gitDir, LOCK_FILE) : `${file}.lock`;
  if (!takeLock(lock)) throw new Error(`${lock} is held by another writer: remove it if no flow command runs`);
  try {
    const next = change(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : undefined);
    if (next === DROP) fs.rmSync(file, { force: true });
    else if (next !== undefined) writeJson(file, next);
    return next === DROP ? undefined : next;
  } finally {
    if (pidIn(lock) === process.pid) fs.rmSync(lock, { force: true });
  }
}

/** The hook and the runtime both write the ledger, so every write goes through here. @param {Repository} repository @param {(ledger: Ledger | undefined) => Ledger | typeof DROP | undefined} change */
const updateLedger = (repository, change) => updateJson(ledgerFile(repository), repository, change);

/** @param {Repository} repository */
const shownFile = (repository) => path.join(repository.gitDir, SHOWN_FILE);

/** Notes the kinds of call the host shows, for the runtime command about to run. @param {Repository} repository @param {Call["kind"][]} kinds */
const noteShown = (repository, kinds) => updateJson(shownFile(repository), repository, () => kinds);

/** The kinds of call the host noted for this command, taken so no later command reads them. @param {Repository} repository @returns {Call["kind"][] | undefined} */
function takeShown(repository) {
  /** @type {Call["kind"][] | undefined} */
  let kinds;
  updateJson(shownFile(repository), repository, (/** @type {unknown} */ found) => {
    if (Array.isArray(found)) kinds = found;
    return found === undefined ? undefined : DROP;
  });
  return kinds;
}

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file @returns {Run | undefined} */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { OWNER, STATE_FILE, JSON_INDENT, DROP, repositoryOf, readLedger, openRun, updateJson, updateLedger, noteShown, takeShown, readRun };
