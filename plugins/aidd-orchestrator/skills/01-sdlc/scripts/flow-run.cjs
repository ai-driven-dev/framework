// @ts-check
"use strict";
// Where a flow run lives, shared by the flow runtime and the hook that holds an open run at a turn end.
// The task folder's flow.json holds the run itself: its flow, mode, phase and route, committed with the task.
// The worktree's git dir holds the pointer to its one open run, never tracked, written by the runtime only, so no lock
// is needed. A model with a shell can still write it.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ flow: string, mode: Mode, at: string, route: Step[], attempt?: number, stops?: string[] }} Run `attempt` counts the runs its task folder started, so a restart is a new run; `stops` are the outcomes that stop it from `at`, which a plugin's route gate lets through.
 * @typedef {{ task: string, flow: string, owner: string, waiting?: true }} Pointer The open run of a worktree: its task folder, its flow folder, the plugin whose hook holds it, and whether it waits for the user.
 * @typedef {{ gitDir: string }} Repository
 */

// Who holds the runs of a flow holding this file: sync stamps the plugin that ships the flow, a flow the generator scaffolds keeps project.
const OWNER = "aidd-orchestrator";
const STATE_FILE = "flow.json";
const POINTER_FILE = "aidd-flow-run.json";
const JSON_INDENT = 2;

/**
 * The worktree's git dir, or undefined outside git. Git resolves it, since a linked worktree's `.git` is a file naming its
 * own git dir and GIT_DIR may move it: the run is per worktree, so its pointer lives there, never in the common dir.
 * A hook gives git its `timeout`; a git that outlasts it is no repository.
 * @param {string} cwd @param {number} [timeout] in milliseconds @returns {Repository | undefined}
 */
function repositoryOf(cwd, timeout) {
  const asked = spawnSync("git", ["rev-parse", "--absolute-git-dir"], { cwd, timeout, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const gitDir = asked.status === 0 ? asked.stdout.trim() : "";
  return gitDir ? { gitDir: path.resolve(gitDir) } : undefined;
}

/** @param {Repository} repository */
const pointerFile = (repository) => path.join(repository.gitDir, POINTER_FILE);

/** The JSON in `file`, or undefined when it is missing or not JSON. @param {string} file @returns {unknown} */
function readJsonOrUndefined(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
}

/** The worktree's pointer, or undefined when it has none or it is not one. @param {Repository} repository @returns {Pointer | undefined} */
function readPointer(repository) {
  const pointer = /** @type {Partial<Pointer> | undefined} */ (readJsonOrUndefined(pointerFile(repository)));
  const valid = typeof pointer?.task === "string" && typeof pointer.flow === "string" && typeof pointer.owner === "string";
  return valid ? /** @type {Pointer} */ (pointer) : undefined;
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

/** Points the worktree at its open run. @param {Repository} repository @param {Pointer} pointer */
const writePointer = (repository, pointer) => writeJson(pointerFile(repository), pointer);

/** Frees the worktree. @param {Repository} repository */
const dropPointer = (repository) => fs.rmSync(pointerFile(repository), { force: true });

/**
 * The pointer's flow folder; once a plugin upgrade moved it, the flow of the same name in `skills`, the caller's own
 * skills folder.
 * @param {Pointer} pointer @param {string} skills
 */
function flowOf(pointer, skills) {
  return fs.existsSync(pointer.flow) ? pointer.flow : path.join(skills, path.basename(pointer.flow));
}

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file @returns {Run | undefined} */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { OWNER, STATE_FILE, JSON_INDENT, repositoryOf, flowOf, readJsonOrUndefined, readPointer, writePointer, dropPointer, writeJson, readRun };
