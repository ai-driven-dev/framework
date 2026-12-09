#!/usr/bin/env node
// @ts-check
"use strict";
// Generated into every plugin that owns flows by scripts/check/engine/sync.cjs, beside the run helper it stamps with that plugin's name; edit the source there.
// Proves the calls of an open flow run. Right before the runtime's own shell command runs it notes the kinds of call
// this host shows, which that command takes; after a tool runs it records the skills loaded and the agents spawned in the
// worktree's ledger; at a turn end it holds, once per phase, a run that is neither finished nor waiting for the user.
// It acts only on a run whose owner is its plugin; the copy of the plugin holding the flow generator owns project flows.
// Reads its event only through `lib/host.cjs`, which turns each host's payload into the neutral `calls`; Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
const { OWNER, openRun, repositoryOf, updateLedger, noteShown } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Call} Call
 * @typedef {import("./flow-run.cjs").Ledger} Ledger
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {{ event: string, cwd: string, command?: string, calls?: Call[], callKinds?: Call["kind"][], stopActive?: boolean }} HostEvent
 * @typedef {{ ledger: Ledger, repository: Repository }} Owned
 */

const EXIT_OK = 0;
const EXIT_USAGE = 1;
// The flow's runtime, whose shell command the hook notices.
const RUNTIME = "flow-state.cjs";
// What each goal of the command line runs; the hooks file wires notice at PreToolUse, record at PostToolUse, stop at Stop.
const GOALS = { notice, record, stop: atStop };

/** The open run of the worktree at `cwd` when this copy owns it. @param {string} cwd @returns {Owned | undefined} */
function ownedRun(cwd) {
  const open = openRun(cwd);
  return open?.ledger.owner === OWNER ? open : undefined;
}

/** Whether the ledger the hook reads is still the one it acts on, under the lock. @param {Ledger | undefined} now @param {Ledger} ledger @returns {now is Ledger} */
const sameRun = (now, ledger) => now?.task === ledger.task && now.owner === OWNER;

/** Before the runtime's own command runs, notes what the host shows, so a route chained to its start reads it too. @param {HostEvent} event */
function notice(event) {
  if (event.event !== "PreToolUse" || !event.command?.includes(RUNTIME)) return;
  const repository = repositoryOf(event.cwd);
  if (repository) noteShown(repository, event.callKinds ?? []);
}

/** Records each call the host saw in the ledger of the run's current phase. @param {HostEvent} event */
function record(event) {
  const calls = event.event === "PostToolUse" ? (event.calls ?? []) : [];
  const owned = calls.length > 0 ? ownedRun(event.cwd) : undefined;
  if (owned) updateLedger(owned.repository, (now) => (sameRun(now, owned.ledger) ? { ...now, calls: [...now.calls, ...calls] } : undefined));
}

/** The runtime of the ledger's flow; once a plugin upgrade moved that flow, the same flow in this copy's plugin. @param {Ledger} ledger */
function runtimeOf(ledger) {
  const recorded = path.join(ledger.flow, "scripts", RUNTIME);
  return require(fs.existsSync(recorded) ? recorded : path.join(__dirname, "..", "skills", path.basename(ledger.flow), "scripts", RUNTIME));
}

/**
 * What the run still needs, as its own runtime says it, once per phase. Empty when the run waits, was held in this
 * phase already, runs on a host that shows no call, or another run took the worktree meanwhile.
 * @param {Owned} owned
 */
function holdOnce({ ledger, repository }) {
  if (ledger.waiting || ledger.held || !ledger.kinds?.length) return "";
  const text = runtimeOf(ledger).stillNeeded(ledger.task);
  const held = updateLedger(repository, (now) => (sameRun(now, ledger) ? { ...now, held: true } : undefined));
  return held ? text : "";
}

/**
 * The turn-end answer for an open run this copy owns; a turn end the host already continued is not held, nor marked
 * held. Throws when the run's runtime cannot say what it needs: it ended, or its task folder lost it.
 * @param {HostEvent} event
 */
function atStop(event) {
  if (event.event !== "Stop" || event.stopActive) return "";
  const owned = ownedRun(event.cwd);
  return owned ? holdOnce(owned) : "";
}

/** @param {keyof typeof GOALS} goal */
function hook(goal) {
  const host = require("./lib/host.cjs");
  // The adapters are untyped: this is the neutral event every one of them returns.
  const event = /** @type {HostEvent | undefined} */ (host.readEvent());
  if (event === undefined) return;
  const text = GOALS[goal](event);
  if (text) host.continueTurn(text);
}

/** @param {string[]} args */
function main([goal, ...rest]) {
  if (!Object.hasOwn(GOALS, goal) || rest.length > 0) {
    process.stderr.write(`usage: flow-proof.cjs ${Object.keys(GOALS).join(" | ")}\n`);
    return EXIT_USAGE;
  }
  try {
    hook(/** @type {keyof typeof GOALS} */ (goal));
  } catch {
    // A broken proof never blocks a tool call or a turn end.
  }
  return EXIT_OK;
}

module.exports = { atStop, record };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
