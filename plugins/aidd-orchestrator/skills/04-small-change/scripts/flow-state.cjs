#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, refuses any outcome its root graph does not draw,
// and refuses an outcome while a report that a call on every path to it declares is missing from the task folder.
// One caller at a time: two concurrent commands can both read then both write, and one of them is lost.
const fs = require("node:fs");
const path = require("node:path");
const { SUCCESS_END, readRoot, stopsAt, stopOutcomes, stoplessPhases, routeHint, readCalls, requiredCalls, reportOf } = require("./custom/flow-graph.cjs");
const { fill, sentenceOf } = require("./lib/message.cjs");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ flow: string, mode: Mode, at: string, route: Step[], attempt?: number }} Run `attempt` counts the runs its task folder started, so a restart is a new run.
 * @typedef {import("./custom/flow-graph.cjs").Root} Root
 * @typedef {import("./lib/message.cjs").Rule} Rule
 * @typedef {import("./lib/message.cjs").Hit} Hit
 * @typedef {{ task: string, file: string }} Context What a command knows of its run.
 * @typedef {{ call: string, report: string }} Missing A call node whose declared report the task folder lacks.
 */

const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
/** @type {readonly Mode[]} */
const MODES = ["auto", "interactive"];
/** A run enters a phase at most this many times, then has to take a stop outcome. */
const MAX_PHASE_ENTRIES = 3;
const FLOW = path.resolve(__dirname, "..");
// The validator's contract travels beside the runtime under a name no contract discovery picks up, so a refusal reads as the validator words it.
const CONTRACT_COPY = "flow-contract.json";
const GRAPH_CHECK = "flow-graph";
const SUCCESS_CHECK = "success-end";
const STOP_CHECK = "phase-stop";
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;
// The task folder's flow.json holds the run, committed with the task.
const STATE_FILE = "flow.json";
const JSON_INDENT = 2;

class Refusal extends Error {}
class Misuse extends Error {}

/** @param {string} message @returns {never} */
function refuse(message) {
  throw new Refusal(message);
}

/** @param {string} message @returns {never} */
function misuse(message) {
  throw new Misuse(message);
}

/** A finding of the custom check `check`, as the contract in `contractFile` words it. @param {string} contractFile @param {string} check @param {Hit} hit */
function sentenceOfCheck(contractFile, check, hit) {
  /** @type {{ rules: Record<string, Rule> }} */
  const contract = JSON.parse(fs.readFileSync(contractFile, "utf8"));
  const found = Object.entries(contract.rules).find(([, rule]) => rule.check === check);
  if (!found) throw new Error(`${contractFile} has no rule for the check ${check}`);
  return sentenceOf(found[0], found[1], hit);
}

/** A finding of the contract check named `check`, as the copy beside this runtime words it. @param {string} check @param {Hit} hit */
const sentence = (check, hit) => sentenceOfCheck(path.join(__dirname, CONTRACT_COPY), check, hit);

/** The run's own sentences, by case, as the contract copy beside this runtime words them. @returns {Record<string, string>} */
const messages = () => JSON.parse(fs.readFileSync(path.join(__dirname, CONTRACT_COPY), "utf8")).messages;

/** The run's sentence for `name`, its values filled in. @param {string} name @param {Record<string, string>} [values] */
const worded = (name, values = {}) => fill(messages()[name], values);

/** @param {string} [flow] @returns {Root} */
function readFlowRoot(flow = FLOW) {
  const file = path.join(flow, "SKILL.md");
  if (!fs.existsSync(file)) refuse(`${file}: ${sentence(GRAPH_CHECK, { case: "missing-root" })}`);
  const root = readRoot(fs.readFileSync(file, "utf8"));
  if (root.problem) refuse(`${file}: line ${root.problem.line}: ${sentence(GRAPH_CHECK, root.problem)}`);
  if (!root.first) refuse(`${file}: ${worded("flow-no-route")}`);
  // Any end but the success one stops a run without proof, so a graph without it would never be gated.
  if (!root.ends.has(SUCCESS_END)) refuse(`${file}: ${sentence(SUCCESS_CHECK, { values: { end: SUCCESS_END } })}`);
  // A phase no outcome stops would hold the worktree with no way out but deleting flow.json.
  const [stopless] = stoplessPhases(root);
  if (stopless) refuse(`${file}: ${sentence(STOP_CHECK, { values: { phase: stopless } })}`);
  return root;
}

/** @param {string} folder */
function flowName(folder) {
  return folder.match(FLOW_NAME)?.[0] ?? folder;
}

/** This flow, by the numbered name its runs record. */
const OWN = flowName(path.basename(FLOW));

/** The run in `file`, undefined when it is missing; invalid JSON throws. @param {string} file @returns {Run | undefined} */
function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/** Writes the run as JSON, whole. @param {string} file @param {Run} run */
const writeRun = (file, run) => fs.writeFileSync(file, `${JSON.stringify(run, null, JSON_INDENT)}\n`);

/** The task's run, refused when another flow owns it: only that flow's runtime may move it. @param {Context} ctx */
function ownRun(ctx) {
  const run = readRun(ctx.file);
  if (run && flowName(run.flow) !== OWN) refuse(worded("run-foreign", { flow: run.flow, own: OWN }));
  return run;
}

/** The phase action's text, or undefined when the phase has none. @param {Root} root @param {string} phase */
function phaseText(root, phase) {
  const file = root.files.get(phase);
  return file && fs.existsSync(path.join(FLOW, file)) ? fs.readFileSync(path.join(FLOW, file), "utf8") : undefined;
}

/** What to read and run on entering a phase, so a model sees each drawn call before acting. @param {Root} root @param {Run} run */
function phaseBrief(root, run) {
  const text = phaseText(root, run.at);
  if (text === undefined) return [];
  const file = root.files.get(run.at);
  const calls = readCalls(text);
  return calls.length ? [worded("phase-read-calls", { file }), ...calls.map((call) => worded("phase-call", { call }))] : [worded("phase-read", { file })];
}

/** @param {Run} run @param {Root} root */
function hasEnded(run, root) {
  return root.ends.has(run.at);
}

/**
 * The reports the calls on every path to `outcome` declare and the task folder lacks. A route to a stopping end needs none.
 * @param {Root} root @param {Run} run @param {string} outcome @param {string} task @returns {Missing[]}
 */
function missingReports(root, run, outcome, task) {
  if (stopsAt(root, root.routes.get(run.at)?.get(outcome))) return [];
  const text = phaseText(root, run.at);
  return (text === undefined ? [] : requiredCalls(text, outcome)).flatMap((call) => {
    const report = reportOf(call);
    return report !== undefined && !fs.existsSync(path.join(task, report)) ? [{ call, report }] : [];
  });
}

/** The command words that stop a run at `phase`. @param {Root} root @param {string} phase */
const stopHint = (root, phase) => routeHint(stopOutcomes(root, phase));

/** @param {Context} ctx @param {string[]} args */
function start(ctx, args) {
  const [mode] = args;
  if (args.length !== 1 || !MODES.includes(/** @type {Mode} */ (mode))) misuse(worded("misuse-start"));
  const root = readFlowRoot();
  const found = ownRun(ctx);
  if (found && !hasEnded(found, root)) return [worded("run-resumed", { phase: found.at, mode: found.mode })];
  /** @type {Run} */
  const run = { flow: OWN, mode: /** @type {Mode} */ (mode), at: /** @type {string} */ (root.first), route: [], attempt: (found?.attempt ?? 0) + 1 };
  writeRun(ctx.file, run);
  return [worded("run-started", { phase: /** @type {string} */ (root.first) }), ...phaseBrief(root, run)];
}

/** @param {Run | undefined} run @returns {asserts run is Run} */
function requireRun(run) {
  if (!run) refuse(worded("run-unstarted"));
}

/** This task's open run. @param {Context} ctx @param {Root} root @returns {Run} */
function openRun(ctx, root) {
  const run = ownRun(ctx);
  requireRun(run);
  if (hasEnded(run, root)) refuse(worded("run-ended", { phase: run.at }));
  return run;
}

/** How often the run already entered `phase`: each entry but a current one ended with a step out of it. @param {Run} run @param {string} phase */
const entriesOf = (run, phase) => run.route.filter((step) => step.phase === phase).length + (run.at === phase ? 1 : 0);

/** Whether the run entered `next` as often as allowed, so a route into it is refused. @param {Root} root @param {Run} run @param {string | undefined} next */
const capped = (root, run, next) => next !== undefined && !root.ends.has(next) && entriesOf(run, next) >= MAX_PHASE_ENTRIES;

/** Refuses a route into a phase the run already entered as often as allowed, naming the stop outcomes. @param {Root} root @param {Run} run @param {string} next */
function refuseLoop(root, run, next) {
  if (!capped(root, run, next)) return;
  refuse(worded("run-capped", { phase: next, times: String(MAX_PHASE_ENTRIES), stop: stopHint(root, run.at) }));
}

/** @param {Context} ctx @param {string[]} args */
function route(ctx, args) {
  const [outcome] = args;
  if (args.length !== 1) misuse(worded("misuse-route"));
  const root = readFlowRoot();
  const found = openRun(ctx, root);
  const drawn = root.routes.get(found.at);
  if (!drawn) refuse(worded("run-lost-phase", { phase: found.at }));
  const next = drawn.get(outcome);
  if (next === undefined) refuse(worded("run-unknown-outcome", { outcome, phase: found.at, outcomes: [...drawn.keys()].join(", ") }));
  refuseLoop(root, found, next);
  const missing = missingReports(root, found, outcome, ctx.task);
  if (missing.length) refuse(missing.map(({ call, report }) => worded("run-missing-report", { outcome, report, call })).join("\n"));
  /** @type {Run} */
  const run = { ...found, at: next, route: [...found.route, { phase: found.at, outcome }] };
  writeRun(ctx.file, run);
  return [worded("run-routed", { outcome, phase: run.at }), ...phaseBrief(root, run)];
}

/** What the caller is told when a command cannot complete, never a stack trace. @param {unknown} error @param {string} file */
function refusalOf(error, file) {
  if (error instanceof Refusal) return error.message;
  if (error instanceof SyntaxError) return worded("run-bad-state", { file });
  return `${file}: ${error instanceof Error ? error.message : String(error)}`;
}

/** The run's task folder and its state file. @param {string} task @returns {Context} */
const contextOf = (task) => ({ task, file: path.join(task, STATE_FILE) });

/** @type {Record<string, (ctx: Context, args: string[]) => string[]>} */
const COMMANDS = { start, route };

function main() {
  const [folder, name, ...args] = process.argv.slice(2);
  let file = folder;
  try {
    if (!folder || !name) misuse(worded("misuse-arguments"));
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse(worded("misuse-folder", { folder }));
    // A project root would make the task folder commit the whole tree.
    if (fs.existsSync(path.join(folder, ".git"))) misuse(worded("misuse-root", { folder }));
    if (!Object.hasOwn(COMMANDS, name)) misuse(worded("misuse-command", { name }));
    // The canonical path, so a task folder spelled in another case or by its Windows short name is still one task.
    const task = fs.realpathSync.native(folder);
    const ctx = contextOf(task);
    file = ctx.file;
    process.stdout.write(`${COMMANDS[name](ctx, args).join("\n")}\n`);
  } catch (error) {
    const usage = error instanceof Misuse;
    process.stderr.write(usage ? `${error.message}\n${worded("usage")}\n` : `${refusalOf(error, file)}\n`);
    process.exitCode = usage ? EXIT_USAGE : EXIT_REFUSED;
  }
}

module.exports = { messages, sentenceOfCheck, CONTRACT_COPY };

if (require.main === module) main();
