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
 * @typedef {{ kinds: Call["kind"][], subagents: boolean }} Seen What the host shows: the kinds of call, and whether a subagent's own calls reach the hook.
 * @typedef {{ task: string, flow: string, owner: string, calls: Call[], seen?: Seen, waiting?: true, held?: true }} Ledger The open run of a worktree, with what proves its current phase.
 * @typedef {{ gitDir: string, top: string }} Repository
 */

const STATE_FILE = "flow.json";
const LEDGER_FILE = "aidd-flow-run.json";
// One lock guards every flow write of a worktree: kept in its git dir, a crash never leaves it in a task folder.
const LOCK_FILE = "aidd-flow-run.lock";
const JSON_INDENT = 2;
// A writer holds the lock for one read and one write: 50 waits of 20 ms outlast any live one.
const LOCK_ATTEMPTS = 50;
const LOCK_WAIT_MS = 20;

/** The worktree's git dir and top folder, or undefined outside git. @param {string} cwd @returns {Repository | undefined} */
function repositoryOf(cwd) {
  const asked = spawnSync("git", ["rev-parse", "--absolute-git-dir", "--show-toplevel"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const [gitDir, top] = asked.status === 0 ? asked.stdout.split(/\r?\n/u) : [];
  return gitDir && top ? { gitDir: path.resolve(gitDir), top: path.resolve(top) } : undefined;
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

/** Removes the ledger: the worktree has no open run. @param {Repository} repository */
function dropLedger(repository) {
  fs.rmSync(ledgerFile(repository), { force: true });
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

/** Whether the process that wrote `lock` is gone; a lock with no pid yet is being taken, so it is live. @param {string} lock */
function abandoned(lock) {
  const pid = Number.parseInt(fs.readFileSync(lock, "utf8"), 10);
  if (!Number.isInteger(pid)) return false;
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "ESRCH";
  }
}

/**
 * Whether the lock was taken, writing this process's pid into it; one whose writer died is taken over. Two writers
 * finding the same dead lock at once can both take it: that needs a crash and a race within one wait.
 * @param {string} lock
 */
function takeLock(lock) {
  for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt++) {
    try {
      fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
      return true;
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      try {
        if (abandoned(lock)) fs.rmSync(lock, { force: true });
      } catch {
        // released between the two calls: the next attempt takes it
      }
      pause(LOCK_WAIT_MS);
    }
  }
  return false;
}

/**
 * Runs `change` on the JSON in `file` while no other writer holds the worktree's lock, and writes what it returns;
 * `undefined` writes nothing. Outside git the lock sits beside the file.
 * @template T
 * @param {string} file
 * @param {Repository | undefined} repository
 * @param {(value: T | undefined) => T | undefined} change
 * @returns {T | undefined}
 */
function updateJson(file, repository, change) {
  const lock = repository ? path.join(repository.gitDir, LOCK_FILE) : `${file}.lock`;
  if (!takeLock(lock)) throw new Error(`${lock} is held by another writer: remove it if no flow command runs`);
  try {
    const next = change(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : undefined);
    if (next !== undefined) writeJson(file, next);
    return next;
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

/** The hook and the runtime both write the ledger, so every write goes through here. @param {Repository} repository @param {(ledger: Ledger | undefined) => Ledger | undefined} change */
const updateLedger = (repository, change) => updateJson(ledgerFile(repository), repository, change);

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file @returns {Run | undefined} */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { STATE_FILE, JSON_INDENT, repositoryOf, readLedger, dropLedger, openRun, updateJson, updateLedger, readRun };
