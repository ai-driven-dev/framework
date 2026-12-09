// @ts-check
"use strict";
// Where a flow run lives, shared by the flow runtime and the hook that proves its calls.
// The task folder's flow.json holds the run itself: its flow, mode, phase and route, committed with the task.
// The ledger holds what proves the current phase: the one open run of a git working tree, its calls and its holds.
// It lives in the worktree's own git dir, never tracked; a model with a shell can still write it.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { STATE_MAX_AGE_MS } = require("./lib/state-age.cjs");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ kind: "skill" | "agent", id: string, fallback?: true }} Call A skill or agent a call node draws or a host showed; `fallback` marks the host's own subagent.
 * @typedef {{ flow: string, mode: Mode, at: string, route: Step[] }} Run
 * @typedef {{ kinds: Call["kind"][], subagents: boolean }} Seen What the host shows: the kinds of call, and whether a subagent's own calls reach the hook.
 * @typedef {{ task: string, flow: string, owner: string, calls: Call[], seen?: Seen, waiting?: true, held?: true }} Ledger The open run of a worktree, with what proves its current phase.
 * @typedef {{ gitDir: string, top: string }} Repository
 * @typedef {{ ledger: Ledger, idle: boolean }} Found
 */

const STATE_FILE = "flow.json";
const LEDGER_FILE = "aidd-flow-run.json";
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
const ledgerFile = (repository) => path.join(repository.gitDir, LEDGER_FILE);

/** The worktree's ledger, and whether its run sat idle past the state age. @param {Repository} repository @returns {Found | undefined} */
function readLedger(repository) {
  const file = ledgerFile(repository);
  try {
    const ledger = JSON.parse(fs.readFileSync(file, "utf8"));
    if (typeof ledger?.task !== "string" || typeof ledger?.flow !== "string" || typeof ledger?.owner !== "string" || !Array.isArray(ledger?.calls)) return undefined;
    return { ledger, idle: Date.now() - fs.statSync(file).mtimeMs > STATE_MAX_AGE_MS };
  } catch {
    return undefined;
  }
}

/** Removes the ledger: the worktree has no open run. @param {Repository} repository */
function dropLedger(repository) {
  fs.rmSync(ledgerFile(repository), { force: true });
}

/** The live open run of the worktree holding `cwd`; an idle ledger is removed. @param {string} cwd @returns {{ ledger: Ledger, repository: Repository } | undefined} */
function openRun(cwd) {
  const repository = repositoryOf(cwd);
  const found = repository && readLedger(repository);
  if (!repository || !found) return undefined;
  if (found.idle) return void dropLedger(repository);
  return { ledger: found.ledger, repository };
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
 * Runs `change` on the JSON in `file` while no other writer holds it, and writes what it returns; `undefined` writes nothing.
 * @template T
 * @param {string} file
 * @param {(value: T | undefined) => T | undefined} change
 * @returns {T | undefined}
 */
function updateJson(file, change) {
  const lock = `${file}.lock`;
  if (!takeLock(lock)) throw new Error(`${file} is held by another writer`);
  try {
    const next = change(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : undefined);
    if (next !== undefined) writeJson(file, next);
    return next;
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

/** @param {string} file @param {(run: Run | undefined) => Run | undefined} change */
const updateRun = (file, change) => updateJson(file, change);

/** The hook and the runtime both write the ledger, so every write goes through here. @param {Repository} repository @param {(ledger: Ledger | undefined) => Ledger | undefined} change */
const updateLedger = (repository, change) => updateJson(ledgerFile(repository), change);

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file @returns {Run | undefined} */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { STATE_FILE, JSON_INDENT, repositoryOf, readLedger, dropLedger, openRun, updateRun, updateLedger, readRun };
