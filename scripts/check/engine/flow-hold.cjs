#!/usr/bin/env node
// @ts-check
"use strict";
// Generated into every plugin that owns flows by scripts/check/engine/sync.cjs, beside the run helper it stamps with that plugin's name; edit the source there.
// Holds, once per phase, a turn ending on an open flow run that is neither finished nor waiting for the user, and gives
// the exact command that moves it on. It acts only on a run whose owner is its plugin; the copy of the plugin holding
// the flow generator owns project flows. Its stop goal is the plugin's one Stop answer, its artifact findings within.
// Returns its verdict to `run` of `lib/host.cjs`, each line a case of the run's own contract messages, which its runtime
// words its `next` from too; Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
const { OWNER, STATE_FILE, repositoryOf, flowOf, readJsonOrUndefined, readPointer, writeJson, readRun } = require("./flow-run.cjs");
const { gitTimeLeft } = require("./lib/hook-state.cjs");

/**
 * @typedef {import("./flow-run.cjs").Pointer} Pointer
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {{ event: string, cwd: string, stopActive?: boolean }} HostEvent
 * @typedef {{ task: string, flow: string, attempt?: number, step: number }} PhaseEntry Which entry of which run's phase a hold names: a restart moves the attempt, a route the step.
 * @typedef {{ case: string, values?: Record<string, unknown> }} Line A case of a messages file and its values.
 * @typedef {{ kind: "inform" | "continue", text?: Line[], person: Line[] }} Verdict
 */

// The flow's runtime, which says what the run still needs.
const RUNTIME = "flow-state.cjs";
// What this hook alone writes in the worktree's git dir, so it needs no lock: the phase entry it last held.
const HELD_FILE = "aidd-flow-held.json";
/** @param {Repository} repository */
const heldFile = (repository) => path.join(repository.gitDir, HELD_FILE);

/** Whether the hook already held this phase entry. @param {Repository} repository @param {PhaseEntry} entry */
function heldAlready(repository, entry) {
  const held = /** @type {Partial<PhaseEntry> | undefined} */ (readJsonOrUndefined(heldFile(repository)));
  return held?.task === entry.task && held.flow === entry.flow && held.attempt === entry.attempt && held.step === entry.step;
}

/** The runtime of the pointer's flow, resolved among this copy's plugin skills once an upgrade moved it. @param {Pointer} pointer */
const runtimeOf = (pointer) => require(path.join(flowOf(pointer, path.join(__dirname, "..", "skills")), "scripts", RUNTIME));

/** The sentences of the run held, by case: its runtime's, read once it was asked what the run needs. @type {Record<string, string>} */
let runMessages = {};

/**
 * What the open run still needs, once per phase entry, as the cases its own runtime's `next` command words, so the hold
 * and `next` say it from one contract. None when the worktree has no open run of this copy's owner, the run waits for the user,
 * or this phase entry was held already.
 * @param {Repository} repository @returns {Line[]}
 */
function holdOnce(repository) {
  const pointer = readPointer(repository);
  if (!pointer) {
    fs.rmSync(heldFile(repository), { force: true });
    return [];
  }
  if (pointer.owner !== OWNER || pointer.waiting) return [];
  const run = readRun(path.join(pointer.task, STATE_FILE));
  if (!run) return [];
  /** @type {PhaseEntry} */
  const entry = { task: pointer.task, flow: pointer.flow, attempt: run.attempt, step: run.route.length };
  if (heldAlready(repository, entry)) return [];
  const runtime = runtimeOf(pointer);
  const needs = runtime.stillNeeded(pointer.task);
  runMessages = runtime.messages();
  writeJson(heldFile(repository), entry);
  return needs;
}

/**
 * The turn-end answer for an open run this copy owns; a turn end the host already continued is not held. Throws when
 * the run's runtime cannot say what it needs: it ended, or its task folder lost it.
 * @param {HostEvent} event @returns {Line[]}
 */
function atStop(event) {
  if (event.event !== "Stop" || event.stopActive) return [];
  // what the artifact scan left of the run's git budget; none left is no repository, since a timeout of 0 never ends
  const left = gitTimeLeft();
  const repository = left > 0 ? repositoryOf(event.cwd, left) : undefined;
  return repository ? holdOnce(repository) : [];
}

/**
 * The plugin's one Stop answer: its artifact findings and its open run's hold continue the turn; what `own` adds is the
 * person's alone. The findings are taken even on a continued turn end, which consumes them; nothing else answers it.
 * `own` throwing aborts the answer before the phase's hold is used up.
 * @param {HostEvent} event
 * @param {() => Line[]} [own]
 * @returns {Verdict | undefined}
 */
function turnEnd(event, own = () => []) {
  let artifacts = [];
  try {
    artifacts = require("./artifacts.cjs").atStop(event);
  } catch {
    // a plugin with no scoped contract has no artifact check, and a broken one never costs the rest its answer
  }
  if (event.stopActive) return undefined;
  const person = own();
  let flow = [];
  try {
    flow = atStop(event);
  } catch {
    // a broken hold never costs the rest its answer
  }
  const text = [...artifacts, ...flow];
  // The person sees what the model is asked.
  return text.length > 0 ? { kind: "continue", text, person: [...artifacts, ...person, ...flow] } : { kind: "inform", person };
}

/** The held run's messages, and the artifact check's whose findings share its answer. */
function messages() {
  try {
    return { ...require("./artifacts.cjs").messages(), ...runMessages };
  } catch {
    return runMessages;
  }
}

// What each goal of the command line runs; the hooks file wires stop at Stop.
const GOALS = { stop: (/** @type {HostEvent} */ event) => turnEnd(event) };

module.exports = { atStop, turnEnd, messages };

if (require.main === module && Object.hasOwn(GOALS, process.argv[2])) require("./lib/host.cjs").run(GOALS[/** @type {keyof typeof GOALS} */ (process.argv[2])], messages);
