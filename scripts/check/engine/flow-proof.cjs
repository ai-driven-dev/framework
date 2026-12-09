#!/usr/bin/env node
// @ts-check
"use strict";
// Generated into every plugin that owns flows by scripts/check/engine/sync.cjs; edit the source there.
// Proves the calls of an open flow run: after a tool runs it records the skills loaded and the agents spawned in the
// run's flow.json, and at the turn end it continues once a run that is neither finished nor waiting for the user.
// It acts only on a run of a flow its plugin owns: one under its plugin root, or, with the `project` scope, one in the project.
// Reads its event only through `lib/host.cjs`, which turns each host's payload into the neutral `calls`; Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { STATE_FILE, openRun, updateRun, readRun } = require("./flow-run.cjs");

/**
 * @typedef {{ kind: "skill" | "agent", id: string }} Call
 * @typedef {{ event: string, host: string, cwd: string, command?: string, calls?: Call[], callKinds?: Call["kind"][] }} HostEvent
 * @typedef {{ at: string, since?: string, calls?: (Call & { at: string, phase: string })[], seen?: { host: string, kinds: Call["kind"][] }, waiting?: boolean }} Run
 * @typedef {"plugin" | "project"} Scope
 * @typedef {{ task: string, flow: string }} Owned
 */

const PLUGIN_ROOT = path.resolve(__dirname, "..");
const SELF = path.join("hooks", path.basename(__filename));
const PROJECT = "project";
const EXIT_OK = 0;
const EXIT_USAGE = 1;
/** The flow runtime gets this long to say what the run still needs; past it, the turn ends unanswered. */
const NEXT_BUDGET_MS = 3000;
// The shell command that starts or routes a run: its own tool call shows the hook runs on this host.
const RUNTIME_COMMAND = /flow-state\.cjs/u;

/** @param {string} file */
function real(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    return path.resolve(file);
  }
}

/** @param {string} inner @param {string} outer */
const isInside = (inner, outer) => {
  const relative = path.relative(outer, inner);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
};

/** The plugin root holding the flow, when a plugin that proves flows holds it. @param {string} flow */
function pluginOf(flow) {
  const root = path.resolve(flow, "..", "..");
  return fs.existsSync(path.join(root, SELF)) ? real(root) : undefined;
}

/**
 * Whether this copy owns the flow: its own plugin's flow, or with the project scope a project flow no plugin holds.
 * @param {string} flow @param {string} top @param {Scope} scope
 */
function owns(flow, top, scope) {
  const plugin = pluginOf(flow);
  if (plugin !== undefined) return plugin === real(PLUGIN_ROOT);
  return scope === PROJECT && isInside(real(flow), real(top));
}

/** The open run of the project at `cwd` when this copy owns it. @param {string} cwd @param {Scope} scope @returns {Owned | undefined} */
function ownedRun(cwd, scope) {
  const open = openRun(cwd);
  if (!open || !owns(open.pointer.flow, open.repository.top, scope)) return undefined;
  return open.pointer;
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
  updateRun(path.join(owned.task, STATE_FILE), (/** @type {Run | undefined} */ run) => {
    if (!run) return undefined;
    const proofs = calls.map(({ kind, id }) => ({ at, phase: run.at, kind, id }));
    return { ...run, seen: { host: event.host, kinds: event.callKinds ?? [] }, calls: [...(run.calls ?? []), ...proofs] };
  });
}

/** What the run still needs, as its own runtime says it; empty when the run waits, ended or cannot say. @param {Owned} owned */
function stillNeeded(owned) {
  const run = /** @type {Run | undefined} */ (readRun(path.join(owned.task, STATE_FILE)));
  if (!run || run.waiting) return "";
  const asked = spawnSync(process.execPath, [path.join(owned.flow, "scripts", "flow-state.cjs"), owned.task, "next"], { encoding: "utf8", timeout: NEXT_BUDGET_MS });
  return asked.status === 0 ? asked.stdout.trim() : "";
}

/**
 * The turn-end answer for an open run this copy owns; the adapter asks only once per turn end.
 * @param {HostEvent} event @param {Scope} scope
 */
function atStop(event, scope) {
  if (event.event !== "Stop") return "";
  try {
    const owned = ownedRun(event.cwd, scope);
    return owned ? stillNeeded(owned) : "";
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
