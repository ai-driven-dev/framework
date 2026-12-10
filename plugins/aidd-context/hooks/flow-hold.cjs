#!/usr/bin/env node
// @ts-check
"use strict";
// Generated into every plugin that owns flows by scripts/check/engine/sync.cjs, beside the run helper it stamps with that plugin's name; edit the source there.
// Holds, once per phase, a turn ending on an open flow run that is neither finished nor waiting for the user, and gives
// the exact command that moves it on. It acts only on a run whose owner is its plugin; the copy of the plugin holding
// the flow generator owns project flows. Reads its event only through `lib/host.cjs`; Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
const { OWNER, STATE_FILE, repositoryOf, flowOf, readJsonOrUndefined, readPointer, writeJson, readRun } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Pointer} Pointer
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {{ event: string, cwd: string, stopActive?: boolean }} HostEvent
 * @typedef {{ task: string, flow: string, attempt?: number, step: number }} PhaseEntry Which entry of which run's phase a hold names: a restart moves the attempt, a route the step.
 */

const EXIT_OK = 0;
const EXIT_USAGE = 1;
// The flow's runtime, which says what the run still needs.
const RUNTIME = "flow-state.cjs";
// What this hook alone writes in the worktree's git dir, so it needs no lock: the phase entry it last held.
const HELD_FILE = "aidd-flow-held.json";
// What each goal of the command line runs; the hooks file wires stop at Stop.
const GOALS = { stop: atStop };

/** @param {Repository} repository */
const heldFile = (repository) => path.join(repository.gitDir, HELD_FILE);

/** Whether the hook already held this phase entry. @param {Repository} repository @param {PhaseEntry} entry */
function heldAlready(repository, entry) {
  const held = /** @type {Partial<PhaseEntry> | undefined} */ (readJsonOrUndefined(heldFile(repository)));
  return held?.task === entry.task && held.flow === entry.flow && held.attempt === entry.attempt && held.step === entry.step;
}

/** The runtime of the pointer's flow, resolved among this copy's plugin skills once an upgrade moved it. @param {Pointer} pointer */
const runtimeOf = (pointer) => require(path.join(flowOf(pointer, path.join(__dirname, "..", "skills")), "scripts", RUNTIME));

/**
 * What the open run still needs, as its own runtime says it, once per phase entry. Empty when the worktree has no open
 * run of this copy's owner, the run waits for the user, or this phase entry was held already.
 * @param {Repository} repository
 */
function holdOnce(repository) {
  const pointer = readPointer(repository);
  if (!pointer) {
    fs.rmSync(heldFile(repository), { force: true });
    return "";
  }
  if (pointer.owner !== OWNER || pointer.waiting) return "";
  const run = readRun(path.join(pointer.task, STATE_FILE));
  if (!run) return "";
  /** @type {PhaseEntry} */
  const entry = { task: pointer.task, flow: pointer.flow, attempt: run.attempt, step: run.route.length };
  if (heldAlready(repository, entry)) return "";
  const text = runtimeOf(pointer).stillNeeded(pointer.task);
  writeJson(heldFile(repository), entry);
  return text;
}

/**
 * The turn-end answer for an open run this copy owns; a turn end the host already continued is not held. Throws when
 * the run's runtime cannot say what it needs: it ended, or its task folder lost it.
 * @param {HostEvent} event
 */
function atStop(event) {
  if (event.event !== "Stop" || event.stopActive) return "";
  const repository = repositoryOf(event.cwd);
  return repository ? holdOnce(repository) : "";
}

/** @param {keyof typeof GOALS} goal */
function hook(goal) {
  const host = require("./lib/host.cjs");
  // The adapters are untyped: this is the neutral event every one of them returns.
  const event = /** @type {HostEvent | undefined} */ (host.readEvent());
  if (event === undefined) return;
  const text = GOALS[goal](event);
  // The person sees what the model is asked, as aidd-context's relay of this hold shows it.
  if (text) host.continueTurn(text, text);
}

/** @param {string[]} args */
function main([goal, ...rest]) {
  if (!Object.hasOwn(GOALS, goal) || rest.length > 0) {
    process.stderr.write(`usage: flow-hold.cjs ${Object.keys(GOALS).join(" | ")}\n`);
    return EXIT_USAGE;
  }
  try {
    hook(/** @type {keyof typeof GOALS} */ (goal));
  } catch {
    // A broken hold never blocks a turn end.
  }
  return EXIT_OK;
}

module.exports = { atStop };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
