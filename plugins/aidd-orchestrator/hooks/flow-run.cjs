// @ts-check
"use strict";
// Where a flow run lives, shared by the flow runtime and the hook that holds an open run at a turn end.
// The task folder's flow.json holds the run itself: its flow, mode, phase and route, committed with the task.
// The worktree's git dir holds the pointer to its one open run, never tracked, written by the runtime only, so no lock
// is needed. A model with a shell can still write it.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { readJson, writeAtomic } = require("./lib/hook-state.cjs");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ flow: string, mode: Mode, at: string, route: Step[], attempt?: number, stops?: string[] }} Run `attempt` counts the runs its task folder started, so a restart is a new run; `stops` are the outcomes that stop it from `at`, which a plugin's route gate lets through.
 * @typedef {{ task: string, flow: string, owner: string, waiting?: true, session?: string }} Pointer The open run of a worktree: its task folder, its flow folder, the plugin whose hook holds it, whether it waits for the user, and the session that moved it last.
 * @typedef {{ gitDir: string }} Repository
 */

// Who holds the runs of a flow holding this file: sync stamps the plugin that ships the flow, a flow the generator scaffolds keeps project.
const OWNER = "aidd-orchestrator";
const STATE_FILE = "flow.json";
const POINTER_FILE = "aidd-flow-run.json";
const JSON_INDENT = 2;
// Where a host's shell names its session, the id its Stop payload carries as session_id: Claude Code, its subagents
// included, and Codex, both checked against a Stop payload. A host naming none leaves a run held in every session.
const SESSION_VARIABLES = ["CLAUDE_CODE_SESSION_ID", "CODEX_THREAD_ID"];
/** The session running this shell, or undefined where its host names none. @param {NodeJS.ProcessEnv} [env] */
const sessionOf = (env = process.env) => SESSION_VARIABLES.map((name) => env[name]).find((id) => typeof id === "string" && id !== "");

// A run is committed with its task, so its files keep the mode any other file of the worktree gets.
const SHARED_MODE = 0o666;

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

/** The worktree's pointer, or undefined when it has none or it is not one. @param {Repository} repository @returns {Pointer | undefined} */
function readPointer(repository) {
  const pointer = /** @type {Partial<Pointer> | null} */ (readJson(pointerFile(repository)));
  const valid = typeof pointer?.task === "string" && typeof pointer.flow === "string" && typeof pointer.owner === "string";
  return valid ? /** @type {Pointer} */ (pointer) : undefined;
}

/** Writes `value` as JSON, whole. @param {string} file @param {unknown} value */
const writeJson = (file, value) => writeAtomic(file, `${JSON.stringify(value, null, JSON_INDENT)}\n`, SHARED_MODE);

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

module.exports = { OWNER, STATE_FILE, POINTER_FILE, sessionOf, repositoryOf, flowOf, readPointer, writePointer, dropPointer, writeJson, readRun };
