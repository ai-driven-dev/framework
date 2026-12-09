#!/usr/bin/env node
// @ts-check
"use strict";
// Generated into every plugin that owns flows by scripts/check/engine/sync.cjs, stamped with that plugin's name; edit the source there.
// Proves the calls of an open flow run: after a tool runs it records the skills loaded and the agents spawned in the
// worktree's ledger, and at a turn end it holds, once per phase, a run that is neither finished nor waiting for the user.
// It acts only on a run whose owner is its plugin; the copy of the plugin holding the flow generator owns project flows.
// Reads its event only through `lib/host.cjs`, which turns each host's payload into the neutral `calls`; Node built-ins only.
const path = require("node:path");
const { openRun, updateLedger } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Call} Call
 * @typedef {import("./flow-run.cjs").Ledger} Ledger
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {{ event: string, cwd: string, command?: string, calls?: Call[], callKinds?: Call["kind"][], subagentCalls?: boolean, stopActive?: boolean }} HostEvent
 * @typedef {{ ledger: Ledger, repository: Repository }} Owned
 */

// Who this copy proves runs for: sync stamps the plugin's name, the flow generator's plugin keeps project.
const OWNER = "aidd-orchestrator";
const EXIT_OK = 0;
const EXIT_USAGE = 1;
// The shell command that starts or routes a run: its own tool call shows the hook runs on this host.
const RUNTIME_COMMAND = /flow-state\.cjs/u;

/** The open run of the worktree at `cwd` when this copy owns it. @param {string} cwd @returns {Owned | undefined} */
function ownedRun(cwd) {
  const open = openRun(cwd);
  return open?.ledger.owner === OWNER ? open : undefined;
}

/** Whether a tool call can matter to a run: a capability call, or the runtime's own command. @param {HostEvent} event */
const mayMatter = (event) => (event.calls?.length ?? 0) > 0 || RUNTIME_COMMAND.test(event.command ?? "");

/** Records what the host shows and each call it saw in the ledger of the run's current phase. @param {HostEvent} event */
function record(event) {
  if (event.event !== "PostToolUse" || !mayMatter(event)) return;
  const owned = ownedRun(event.cwd);
  if (!owned) return;
  const seen = { kinds: event.callKinds ?? [], subagents: event.subagentCalls === true };
  updateLedger(owned.repository, (ledger) => (ledger ? { ...ledger, seen, calls: [...ledger.calls, ...(event.calls ?? [])] } : undefined));
}

/**
 * What the run still needs, as its own runtime says it, once per phase. Empty when the run waits, was held in this
 * phase already, or runs on a host that showed no call.
 * @param {Owned} owned
 */
function holdOnce({ ledger, repository }) {
  if (ledger.waiting || ledger.held || !ledger.seen?.kinds.length) return "";
  const { stillNeeded } = require(path.join(ledger.flow, "scripts", "flow-state.cjs"));
  const text = stillNeeded(ledger.task);
  updateLedger(repository, (now) => (now ? { ...now, held: true } : undefined));
  return text;
}

/**
 * The turn-end answer for an open run this copy owns; a turn end the host already continued is not held, nor marked
 * held. Empty when the run's runtime cannot say what it needs: it ended, or its task folder lost it.
 * @param {HostEvent} event
 */
function atStop(event) {
  if (event.event !== "Stop" || event.stopActive) return "";
  try {
    const owned = ownedRun(event.cwd);
    return owned ? holdOnce(owned) : "";
  } catch {
    return "";
  }
}

/** @param {string} goal */
function hook(goal) {
  const host = require("./lib/host.cjs");
  // The adapters are untyped: this is the neutral event every one of them returns.
  const event = /** @type {HostEvent | undefined} */ (host.readEvent());
  if (event === undefined) return;
  if (goal === "record") record(event);
  else {
    const text = atStop(event);
    if (text !== "") host.continueTurn(text);
  }
}

/** @param {string[]} args */
function main([goal, ...rest]) {
  if ((goal !== "record" && goal !== "stop") || rest.length > 0) {
    process.stderr.write("usage: flow-proof.cjs record | stop\n");
    return EXIT_USAGE;
  }
  try {
    hook(goal);
  } catch {
    // A broken proof never blocks a tool call or a turn end.
  }
  return EXIT_OK;
}

module.exports = { atStop };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
