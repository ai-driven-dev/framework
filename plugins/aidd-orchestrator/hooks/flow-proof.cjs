#!/usr/bin/env node
// @ts-check
"use strict";
// Generated into every plugin that owns flows by scripts/check/engine/sync.cjs, stamped with that plugin's name; edit the source there.
// Proves the calls of an open flow run: after a tool runs it records the skills loaded and the agents spawned in the
// run's flow.json, and at a turn end it holds, once per phase, a run that is neither finished nor waiting for the user.
// It acts only on a run whose owner is its plugin, or, with the `project` scope, a run of a project flow.
// Reads its event only through `lib/host.cjs`, which turns each host's payload into the neutral `calls`; Node built-ins only.
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { STATE_FILE, openRun, updateRun, readRun } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Call} Call
 * @typedef {import("./flow-run.cjs").Run} Run
 * @typedef {import("./flow-run.cjs").Pointer} Pointer
 * @typedef {{ event: string, cwd: string, command?: string, calls?: Call[], callKinds?: Call["kind"][], stopActive?: boolean }} HostEvent
 * @typedef {"plugin" | "project"} Scope
 */

// The plugin this copy proves runs for, stamped by sync.
const OWNER = "aidd-orchestrator";
const PROJECT = "project";
const EXIT_OK = 0;
const EXIT_USAGE = 1;
/** The flow runtime gets this long to say what the run still needs; past it, the turn ends unanswered. */
const NEXT_BUDGET_MS = 3000;
// The shell command that starts or routes a run: its own tool call shows the hook runs on this host.
const RUNTIME_COMMAND = /flow-state\.cjs/u;

/** The open run of the worktree at `cwd` when this copy owns it. @param {string} cwd @param {Scope} scope @returns {Pointer | undefined} */
function ownedRun(cwd, scope) {
  const pointer = openRun(cwd)?.pointer;
  if (!pointer) return undefined;
  return pointer.owner === OWNER || (scope === PROJECT && pointer.owner === PROJECT) ? pointer : undefined;
}

/** Whether a tool call can matter to a run: a capability call, or the runtime's own command. @param {HostEvent} event */
const mayMatter = (event) => (event.calls?.length ?? 0) > 0 || RUNTIME_COMMAND.test(event.command ?? "");

/** Records what the host shows and each call it saw, in the phase the run is in. @param {HostEvent} event @param {Scope} scope */
function record(event, scope) {
  if (event.event !== "PostToolUse" || !mayMatter(event)) return;
  const owned = ownedRun(event.cwd, scope);
  if (!owned) return;
  const at = new Date().toISOString();
  const calls = event.calls ?? [];
  updateRun(path.join(owned.task, STATE_FILE), (run) => {
    if (!run) return undefined;
    const proofs = calls.map((call) => ({ at, phase: run.at, ...call }));
    return { ...run, seen: { kinds: event.callKinds ?? [] }, calls: [...(run.calls ?? []), ...proofs] };
  });
}

/**
 * What the run still needs, as its own runtime says it, once per phase: the hold marks the phase entry it held for.
 * Empty when the run waits, ended, was held in this phase already, or cannot say.
 * @param {Pointer} owned
 */
function holdOnce(owned) {
  const file = path.join(owned.task, STATE_FILE);
  const run = readRun(file);
  if (!run || run.waiting || run.heldAt === run.since) return "";
  const asked = spawnSync(process.execPath, [path.join(owned.flow, "scripts", "flow-state.cjs"), owned.task, "next"], { encoding: "utf8", timeout: NEXT_BUDGET_MS });
  const text = asked.status === 0 ? asked.stdout.trim() : "";
  if (text !== "") updateRun(file, (now) => (now && now.since === run.since ? { ...now, heldAt: now.since } : undefined));
  return text;
}

/** The turn-end answer for an open run this copy owns; a turn end the host already continued is not held, nor marked held. @param {HostEvent} event @param {Scope} scope */
function atStop(event, scope) {
  if (event.event !== "Stop" || event.stopActive) return "";
  try {
    const owned = ownedRun(event.cwd, scope);
    return owned ? holdOnce(owned) : "";
  } catch {
    return "";
  }
}

/** @param {string} goal @param {Scope} scope */
function hook(goal, scope) {
  const host = require("./lib/host.cjs");
  // The adapters are untyped: this is the neutral event every one of them returns.
  const event = /** @type {HostEvent | undefined} */ (host.readEvent());
  if (event === undefined) return;
  if (goal === "record") record(event, scope);
  else {
    const text = atStop(event, scope);
    if (text !== "") host.continueTurn(text);
  }
}

/** @param {string[]} args */
function main([goal, scope = "plugin"]) {
  if ((goal !== "record" && goal !== "stop") || (scope !== "plugin" && scope !== PROJECT)) {
    process.stderr.write("usage: flow-proof.cjs record | stop [project]\n");
    return EXIT_USAGE;
  }
  try {
    hook(goal, scope);
  } catch {
    // A broken proof never blocks a tool call or a turn end.
  }
  return EXIT_OK;
}

module.exports = { atStop };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
